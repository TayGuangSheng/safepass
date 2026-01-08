import { useEffect } from "react";
import { useRouter } from "next/router";

export default function CommunityIndex() {
  const router = useRouter();

  useEffect(() => {
    void router.replace("/community/home");
  }, [router]);

  return null;
}
