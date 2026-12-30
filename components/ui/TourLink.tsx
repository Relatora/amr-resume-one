"use client";

// A link to a project's guided demo. It says which theme the visitor is in,
// so the demo opens the same way instead of flashing the other one. The theme
// is read as the link is pressed: it can be toggled after the page loads.
function inCurrentTheme(address: string) {
  const url = new URL(address, window.location.href);
  const light = document.documentElement.classList.contains("light");
  url.searchParams.set("theme", light ? "light" : "dark");
  return url.href;
}

export default function TourLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const aim = (e: React.SyntheticEvent<HTMLAnchorElement>) => {
    e.currentTarget.href = inCurrentTheme(href);
  };
  return (
    <a
      href={href}
      // Pointer down covers middle-click and the context menu; click covers the keyboard.
      onPointerDown={aim}
      onClick={aim}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}
