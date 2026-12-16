import { Link } from "next-view-transitions";
import s from "./not-found.module.css";

// Old placeholder, kept for reference:
// export default function Page() {
//   return <div className="main-grid">404 - Not Found</div>;
// }

// Simple 404: "404" dead centre of the screen, a link home underneath.
// Header, logo and footer still come from the layout.
export default function NotFound() {
  return (
    <section className={s.notFound}>
      <h1 className={s.code}>404</h1>
      <Link href="/" className={s.home}>
        Back to Home
      </Link>
    </section>
  );
}
