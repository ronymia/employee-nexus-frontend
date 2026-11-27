export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function PayrollItemIdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
