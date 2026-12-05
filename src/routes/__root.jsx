import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";
import ResumeRoom from "@/components/game/ResumeRoom";
import { Base44Scripts } from "base44:document";
import appCss from "@/index.css?url";

export const Route = createRootRoute({
  // Per-page <title>/meta come from each route's head(); this is the shared base.
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "تحدي التفاهم | لعبة جماعية للتواصل السريع" },
      {
        name: "description",
        content: "تحدي التفاهم لعبة جماعية عربية تعتمد على التواصل اللفظي وسرعة البديهة والتعاون بين فريقين.",
      },
      { name: "theme-color", content: "#0b0718" },
    ],
    links: [
      {
        rel: "icon",
        type: "image/png",
        href: "https://media.base44.com/images/public/6b0b5d3f8e121d8296d929d7/a6a1e9ee8782123c321ad47110c214cd_generated_image.png",
      },
      {
        rel: "apple-touch-icon",
        href: "https://media.base44.com/images/public/6b0b5d3f8e121d8296d929d7/a6a1e9ee8782123c321ad47110c214cd_generated_image.png",
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Tajawal:wght@400;500;700;800;900&display=swap",
      },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: () => <NotFound />,
  shellComponent: RootDocument,
  component: RootComponent,
});

function RootComponent() {
  return (
    <AuthProvider>
      <ResumeRoom />
      <Outlet />
      <Toaster position="top-center" theme="dark" />
    </AuthProvider>
  );
}

// The document. There is no index.html: the server renders <html> from here.
function RootDocument({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
      </head>
      {/* data-react-root: the builder's preview bridge looks for #root and falls back to this. */}
      <body data-react-root="true">
        {children}
        <Base44Scripts />
        <Scripts />
      </body>
    </html>
  );
}