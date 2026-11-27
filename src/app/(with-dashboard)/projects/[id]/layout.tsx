export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function ProjectIdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
