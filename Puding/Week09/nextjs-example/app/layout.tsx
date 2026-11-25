export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body><header>This is Global Header</header>{children}<footer>This is Global Footer</footer></body></html>;
}
