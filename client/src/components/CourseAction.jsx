import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// The main call-to-action on the course page. Enroll/Buy are added in Phases 7 & 8.
export default function CourseAction({ course }) {
  const { user } = useAuth();
  const location = useLocation();

  if (course.isOwner) {
    return (
      <Link to={`/instructor/courses/${course.id}/edit`} className="btn-primary w-full">
        Edit course
      </Link>
    );
  }
  if (course.isEnrolled) {
    return (
      <Link to={`/learn/${course.slug}`} className="btn-primary w-full">
        Go to course
      </Link>
    );
  }
  if (!user) {
    return (
      <Link to="/login" state={{ from: location }} className="btn-primary w-full">
        Log in to enroll
      </Link>
    );
  }
  return null;
}
