import { useEffect } from "react";
import { useRouter } from "next/router";

export default function WealthRedirect() {
  const router = useRouter();

  useEffect(() => {
    void router.replace("/community/banking");
  }, [router]);

  return null;
}
