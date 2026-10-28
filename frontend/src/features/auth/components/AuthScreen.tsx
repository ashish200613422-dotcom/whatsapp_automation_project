import { AuthForm } from "./AuthForm";
import { AuthStory } from "./AuthStory";

type AuthScreenProps = {
  mode: "login" | "register";
};

export function AuthScreen({ mode }: AuthScreenProps) {
  return (
    <main className="auth-screen">
      <AuthStory />
      <AuthForm mode={mode} />
    </main>
  );
}
