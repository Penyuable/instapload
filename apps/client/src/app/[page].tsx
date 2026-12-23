import { Redirect, useLocalSearchParams } from "expo-router";
import Main from "../Main";

const pages = [
  "dashboard",
  "calendar",
  "content",
  "analytics",
  "ideas",
  "accounts",
];

export default function WorkspacePage() {
  const { page } = useLocalSearchParams<{ page: string }>();
  if (!pages.includes(page)) return <Redirect href="/dashboard" />;
  return <Main />;
}
