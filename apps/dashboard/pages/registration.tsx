import { useEffect } from "react";
import { useRouter } from "next/router";

export default function RegistrationRedirect() {
  const router = useRouter();

  useEffect(() => {
    void router.replace("/kiosk");
  }, [router]);

  return null;
}
