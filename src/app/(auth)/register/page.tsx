import AuthForm, { type AuthPageProps } from "../../../components/auth-form";

export const metadata = { title: "Create account | PlaySlot" };

export default function Page(props: AuthPageProps) {
  return <AuthForm mode="register" {...props} />;
}
