import AuthForm, { type AuthPageProps } from "../../../components/auth-form";

export const metadata = { title: "Confirm email | PlaySlot" };

export default function Page(props: AuthPageProps) {
  return <AuthForm mode="confirm" {...props} />;
}
