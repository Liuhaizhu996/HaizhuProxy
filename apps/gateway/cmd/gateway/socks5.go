package main

import (
	"bufio"
	"context"
	"encoding/binary"
	"fmt"
	"io"
	"net"
	"strconv"
	"time"

	"go.uber.org/zap"
)

// SOCKS5Server implements RFC 1928 (SOCKS5) with user/pass authentication
// (RFC 1929). It only supports the CONNECT command; BIND and UDP ASSOCIATE
// are out of scope for the v1 gateway.
type SOCKS5Server struct {
	log     *zap.SugaredLogger
	control *ControlPlaneClient
	meter   *Meter
	quota   *QuotaEnforcer
	cfg     *Config
	ln      net.Listener
}

func NewSOCKS5Server(log *zap.SugaredLogger, control *ControlPlaneClient, meter *Meter, quota *QuotaEnforcer, cfg *Config) *SOCKS5Server {
	return &SOCKS5Server{log: log, control: control, meter: meter, quota: quota, cfg: cfg}
}

func (s *SOCKS5Server) ListenAndServe() error {
	addr := fmt.Sprintf(":%d", s.cfg.SOCKS5Port)
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return err
	}
	s.ln = ln
	s.log.Infow("SOCKS5 proxy listening", "addr", addr)

	for {
		conn, err := ln.Accept()
		if err != nil {
			return err
		}
		go s.handleConn(conn)
	}
}

func (s *SOCKS5Server) Shutdown() {
	if s.ln != nil {
		_ = s.ln.Close()
	}
}

func (s *SOCKS5Server) handleConn(conn net.Conn) {
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(60 * time.Second))
	br := bufio.NewReader(conn)

	// --- 1. Greeting ---
	ver, err := br.ReadByte()
	if err != nil || ver != 0x05 {
		return
	}
	nmethods, err := br.ReadByte()
	if err != nil || nmethods == 0 {
		return
	}
	methods := make([]byte, int(nmethods))
	if _, err := io.ReadFull(br, methods); err != nil {
		return
	}
	// Advertise user/pass (0x02). We don't allow no-auth (0x00).
	if !byteIn(0x02, methods) {
		conn.Write([]byte{0x05, 0xFF}) // no acceptable methods
		return
	}
	if _, err := conn.Write([]byte{0x05, 0x02}); err != nil {
		return
	}

	// --- 2. User/pass subnegotiation (RFC 1929) ---
	verAuth, err := br.ReadByte()
	if err != nil || verAuth != 0x01 {
		return
	}
	ulen, err := br.ReadByte()
	if err != nil {
		return
	}
	uname := make([]byte, int(ulen))
	if _, err := io.ReadFull(br, uname); err != nil {
		return
	}
	plen, err := br.ReadByte()
	if err != nil {
		return
	}
	passwd := make([]byte, int(plen))
	if _, err := io.ReadFull(br, passwd); err != nil {
		return
	}

	verify, err := s.control.VerifyCredential(context.Background(), string(uname), string(passwd))
	if err != nil || verify == nil {
		conn.Write([]byte{0x01, 0x01}) // failure
		s.log.Infow("socks5 auth failed", "username", string(uname), "err", err)
		return
	}
	if _, err := conn.Write([]byte{0x01, 0x00}); err != nil { // success
		return
	}
	// From now on the connection is long-lived; clear the deadline.
	_ = conn.SetDeadline(time.Time{})

	// --- 3. Request ---
	hdr := make([]byte, 4)
	if _, err := io.ReadFull(br, hdr); err != nil {
		return
	}
	if hdr[0] != 0x05 {
		return
	}
	cmd := hdr[1]
	// RSV = hdr[2]
	atyp := hdr[3]

	var host string
	switch atyp {
	case 0x01: // IPv4
		buf := make([]byte, 4)
		if _, err := io.ReadFull(br, buf); err != nil {
			return
		}
		host = net.IP(buf).String()
	case 0x03: // domain
		l, err := br.ReadByte()
		if err != nil {
			return
		}
		buf := make([]byte, int(l))
		if _, err := io.ReadFull(br, buf); err != nil {
			return
		}
		host = string(buf)
	case 0x04: // IPv6
		buf := make([]byte, 16)
		if _, err := io.ReadFull(br, buf); err != nil {
			return
		}
		host = net.IP(buf).String()
	default:
		s.reply(conn, 0x08, nil, 0) // address type not supported
		return
	}
	portBuf := make([]byte, 2)
	if _, err := io.ReadFull(br, portBuf); err != nil {
		return
	}
	port := binary.BigEndian.Uint16(portBuf)
	hostPort := net.JoinHostPort(host, strconv.Itoa(int(port)))

	if cmd != 0x01 { // only CONNECT
		s.reply(conn, 0x07, nil, 0) // command not supported
		return
	}

	// --- 4. Quota check ---
	allowed, reason, err := s.quota.CheckPermission(context.Background(), verify, verify.UserID, s.cfg.MaxConnsPerUser)
	if err != nil {
		s.reply(conn, 0x01, nil, 0)
		return
	}
	if !allowed {
		s.log.Infow("socks5 rejected", "user", verify.UserID, "reason", reason)
		s.reply(conn, 0x02, nil, 0) // connection not allowed
		return
	}

	// --- 5. Dial upstream ---
	upstream, err := net.DialTimeout("tcp", hostPort, 15*time.Second)
	if err != nil {
		s.log.Infow("socks5 dial failed", "host", hostPort, "err", err)
		s.reply(conn, 0x05, nil, 0) // connection refused
		return
	}
	defer upstream.Close()

	// Reply success with the bound address (we lie with 0.0.0.0:0; clients
	// don't actually use it).
	if err := s.reply(conn, 0x00, net.IPv4(0, 0, 0, 0), 0); err != nil {
		return
	}

	// --- 6. Account + pump bytes ---
	if _, err := s.meter.IncConnection(context.Background(), verify.UserID); err == nil {
		defer s.meter.DecConnection(context.Background(), verify.UserID)
	}
	_ = s.meter.IncRequest(context.Background(), verify.UserID, verify.EndpointID)

	socksRequestsTotal.Inc()
	pipeAndMeter(context.Background(), conn, upstream, s.meter, verify, s.quota, s.cfg.FlushIntervalMS)
}

// reply writes a SOCKS5 reply to the client. bndAddr may be nil for
// error replies (we send 0.0.0.0:0).
func (s *SOCKS5Server) reply(conn net.Conn, rep byte, bndAddr net.IP, bndPort uint16) error {
	out := []byte{0x05, rep, 0x00}
	if bndAddr == nil {
		out = append(out, 0x01, 0, 0, 0, 0)
	} else if v4 := bndAddr.To4(); v4 != nil {
		out = append(out, 0x01)
		out = append(out, v4...)
	} else {
		out = append(out, 0x04)
		out = append(out, bndAddr.To16()...)
	}
	pb := make([]byte, 2)
	binary.BigEndian.PutUint16(pb, bndPort)
	out = append(out, pb...)
	_, err := conn.Write(out)
	return err
}

func byteIn(target byte, list []byte) bool {
	for _, b := range list {
		if b == target {
			return true
		}
	}
	return false
}
