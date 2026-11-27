export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function BusinessIdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
