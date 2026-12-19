import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="not-found card">
      <span className="state-icon">
        <Compass size={26} />
      </span>
      <p className="not-found-code">404</p>
      <h1>Page not found</h1>
      <p className="muted-note">
        The page you're looking for doesn't exist or may have been moved.
      </p>
      <Link to="/" className="btn btn-primary">
        <ArrowLeft size={16} /> Back to dashboard
      </Link>
    </div>
  );
}
