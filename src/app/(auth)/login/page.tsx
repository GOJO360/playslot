import AuthForm, { type AuthPageProps } from "../../../components/auth-form";

export const metadata = { title: "Sign in | PlaySlot" };

export default function Page(props: AuthPageProps) {
  return <AuthForm mode="login" {...props} />;
}
