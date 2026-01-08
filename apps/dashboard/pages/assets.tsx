import { useEffect } from "react";
import { useRouter } from "next/router";

export default function AssetsRedirect() {
  const router = useRouter();

  useEffect(() => {
    void router.replace("/community/market");
  }, [router]);

  return null;
}
