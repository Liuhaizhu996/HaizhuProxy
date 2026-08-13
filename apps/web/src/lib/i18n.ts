// i18n store — 轻量级国际化状态管理
// 基于 Zustand,语言偏好持久化到 localStorage。
// 切换语言后所有使用 t() 的组件自动重渲染。
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { translations, type Locale, type TranslationKey } from "./dictionaries";

interface I18nState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggle: () => void;
  t: (key: TranslationKey) => string;
}

export const useI18n = create<I18nState>()(
  persist(
    (set, get) => ({
      locale: "en",
      setLocale: (locale) => set({ locale }),
      toggle: () =>
        set((s) => ({ locale: s.locale === "en" ? "zh" : "en" })),
      t: (key) => {
        const { locale } = get();
        const dict = translations[locale];
        return dict[key] ?? translations.en[key] ?? key;
      },
    }),
    {
      name: "haizhu-locale",
      storage: createJSONStorage(() => localStorage),
      // 仅持久化 locale,不持久化函数
      partialize: (s) => ({ locale: s.locale }),
    }
  )
);
