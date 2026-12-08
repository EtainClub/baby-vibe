"use client";

import { useSyncExternalStore, useEffect } from "react";

import english from "@/lib/house-english.json";

const translations: Record<string, string> = english;
const korean = (value: string) => value;
const translated = (value: string) => translations[value] ?? value;

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("house-language", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("house-language", update);
  };
}
function getLanguage() {
  try {
    return localStorage.getItem("house-language") === "en" ? "en" : "ko";
  } catch {
    return "ko";
  }
}
export function useHouseLanguage() {
  const language = useSyncExternalStore(subscribe, getLanguage, () => "ko");
  return {
    language,
    tr: language === "en" ? translated : korean,
    t: (ko: string, en: string) => (language === "en" ? en : ko),
  };
}
export function DocumentLanguage() {
  const { language } = useHouseLanguage();
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return null;
}
export function LanguageSwitch() {
  const { language } = useHouseLanguage();
  return (
    <button
      className="house-language"
      aria-label={language === "ko" ? "Switch to English" : "한국어로 전환"}
      onClick={() => {
        const next = language === "ko" ? "en" : "ko";
        localStorage.setItem("house-language", next);
        document.documentElement.lang = next;
        window.dispatchEvent(new Event("house-language"));
      }}
    >
      <span aria-hidden="true">◎</span> {language === "ko" ? "KO" : "EN"}{" "}
      <small>⌄</small>
    </button>
  );
}
