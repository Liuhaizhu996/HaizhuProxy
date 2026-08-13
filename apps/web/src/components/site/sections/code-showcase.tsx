"use client";

import * as React from "react";
import { Copy } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/site/reveal";
import { Card } from "@/components/ui/card";
import { cn, copyToClipboard } from "@/lib/utils";
import { toast } from "sonner";

const SAMPLES: Record<string, string> = {
  Python: `import requests

proxies = {
    "http":  "http://hzp_8821a4f2:9xK7mP2q@us-res.ash01.haizhu.net:10000",
    "https": "http://hzp_8821a4f2:9xK7mP2q@us-res.ash01.haizhu.net:10000",
}

r = requests.get("https://ipinfo.io/json", proxies=proxies, timeout=10)
print(r.json())`,
  "Node.js": `import fetch from "node-fetch";
import { HttpsProxyAgent } from "https-proxy-agent";

const agent = new HttpsProxyAgent(
  "http://hzp_8821a4f2:9xK7mP2q@us-res.ash01.haizhu.net:10000"
);

const res = await fetch("https://ipinfo.io/json", { agent });
console.log(await res.json());`,
  cURL: `curl -x http://hzp_8821a4f2:9xK7mP2q@us-res.ash01.haizhu.net:10000 \\
  https://ipinfo.io/json`,
  Go: `package main

import (
	"fmt"
	"io"
	"net/http"
	"net/url"
)

func main() {
	proxyURL, _ := url.Parse("http://hzp_8821a4f2:9xK7mP2q@us-res.ash01.haizhu.net:10000")
	client := &http.Client{
		Transport: &http.Transport{Proxy: http.ProxyURL(proxyURL)},
	}
	resp, _ := client.Get("https://ipinfo.io/json")
	body, _ := io.ReadAll(resp.Body)
	fmt.Println(string(body))
}`,
};

export function CodeShowcase() {
  const [lang, setLang] = React.useState<keyof typeof SAMPLES>("Python");

  const copy = async () => {
    if (await copyToClipboard(SAMPLES[lang])) toast.success("Code copied");
  };

  return (
    <section className="relative py-20 sm:py-28">
      <div className="container-tight">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <SectionHeading
              align="left"
              eyebrow="For developers"
              title="Integrate in any language"
              description="Standard HTTP and SOCKS5 authentication. Drop your credentials into any HTTP client and start routing immediately — no SDK required."
            />
            <ul className="mt-6 space-y-3">
              {[
                "HTTP / HTTPS / SOCKS5 / SOCKS4 support",
                "User-pass or IP-whitelist authentication",
                "Dynamic endpoint rotation via API",
                "Usage & balance query endpoints",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  <span className="text-muted-foreground">{f}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={0.1}>
            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-border bg-card/60 px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-destructive/60" />
                  <span className="h-3 w-3 rounded-full bg-warning/60" />
                  <span className="h-3 w-3 rounded-full bg-success/60" />
                </div>
                <div className="flex items-center gap-1">
                  {(Object.keys(SAMPLES) as (keyof typeof SAMPLES)[]).map(
                    (l) => (
                      <button
                        key={l}
                        onClick={() => setLang(l)}
                        className={cn(
                          "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                          lang === l
                            ? "bg-primary/15 text-primary"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {l}
                      </button>
                    )
                  )}
                </div>
                <button
                  onClick={copy}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  aria-label="Copy code"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <pre className="overflow-x-auto p-4 text-xs leading-relaxed">
                <code className="font-mono text-foreground/90">
                  {SAMPLES[lang]}
                </code>
              </pre>
            </Card>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
