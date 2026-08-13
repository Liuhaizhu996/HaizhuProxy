"use client";

// 语言切换器 —— 下拉菜单,中/英文互切
// 偏好持久化到 localStorage(由 i18n store 处理)
import { Globe, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LocaleSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn("gap-1.5 px-2", className)}
          aria-label={t("lang.switch")}
        >
          <Globe className="h-4 w-4" />
          <span className="text-xs font-medium">
            {locale === "en" ? "EN" : "中"}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[140px]">
        <DropdownMenuItem
          onClick={() => setLocale("en")}
          className="flex items-center justify-between"
        >
          <span>{t("lang.en")}</span>
          {locale === "en" && <Check className="h-3.5 w-3.5" />}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setLocale("zh")}
          className="flex items-center justify-between"
        >
          <span>{t("lang.zh")}</span>
          {locale === "zh" && <Check className="h-3.5 w-3.5" />}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
