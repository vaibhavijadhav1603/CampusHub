import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { enrollInCourse } from '../api/enrollments';
import { getErrorMessage } from '../api/axios';
import BuyButton from './BuyButton';

// The main call-to-action on the course page.
export default function CourseAction({ course }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const enroll = useMutation({
    mutationFn: () => enrollInCourse(course.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course', course.slug] });
      queryClient.invalidateQueries({ queryKey: ['my-enrollments'] });
      toast.success("You're enrolled! Happy learning.");
      navigate(`/learn/${course.slug}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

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
  if (user.role !== 'STUDENT') {
    return <p className="text-sm text-gray-500">Log in with a student account to enroll.</p>;
  }
  if (course.priceInPaise === 0) {
    return (
      <button
        className="btn-primary w-full"
        disabled={enroll.isPending}
        onClick={() => enroll.mutate()}
      >
        {enroll.isPending ? 'Enrolling...' : 'Enroll for free'}
      </button>
    );
  }
  return <BuyButton course={course} />;
}
