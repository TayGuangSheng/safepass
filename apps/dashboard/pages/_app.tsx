import type { AppProps } from "next/app";
import Head from "next/head";
import { useEffect } from "react";
import "../styles/globals.css";

const BOOT_KEY = "safepass_boot_id";
const RESET_KEYS = [
  "safepass_demo",
  "safepass_issuer",
  "safepass_registered",
  "safepass_community_session",
  "safepass_aid_session",
  "safepass_community_queue",
];

export default function App({ Component, pageProps }: AppProps) {
  useEffect(() => {
    const checkBoot = async () => {
      try {
        const host = window.location.hostname;
        const bootUrl = `${window.location.protocol}//${host}:4000/meta/boot`;
        const response = await fetch(bootUrl);
        if (!response.ok) return;
        const data = (await response.json()) as { bootId?: string };
        if (!data.bootId) return;
        const previous = localStorage.getItem(BOOT_KEY);
        if (previous !== data.bootId) {
          RESET_KEYS.forEach((key) => localStorage.removeItem(key));
          localStorage.setItem(BOOT_KEY, data.bootId);
        }
      } catch {
        // Ignore boot check if backend is offline.
      }
    };
    checkBoot();
  }, []);

  return (
    <>
      <Head>
        <link rel="icon" href="/favicon.svg" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}
