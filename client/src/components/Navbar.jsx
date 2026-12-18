import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const linkClass = ({ isActive }) =>
  `text-sm font-medium ${isActive ? 'text-indigo-600' : 'text-gray-600 hover:text-gray-900'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    await logout();
    toast.success('Logged out');
    navigate('/');
  }

  const links = (
    <>
      <NavLink to="/courses" className={linkClass} onClick={() => setOpen(false)}>
        Courses
      </NavLink>
      {user?.role === 'STUDENT' && (
        <NavLink to="/my-learning" className={linkClass} onClick={() => setOpen(false)}>
          My Learning
        </NavLink>
      )}
      {user?.role === 'INSTRUCTOR' && (
        <NavLink to="/instructor" className={linkClass} onClick={() => setOpen(false)}>
          Instructor
        </NavLink>
      )}
      {user?.role === 'ADMIN' && (
        <NavLink to="/admin" className={linkClass} onClick={() => setOpen(false)}>
          Admin
        </NavLink>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/90 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <div className="flex items-center gap-8">
          <Link to="/" className="text-xl font-bold text-indigo-600">
            CampusHub
          </Link>
          <div className="hidden items-center gap-6 md:flex">{links}</div>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="text-sm text-gray-600">
                Hi, <span className="font-medium text-gray-900">{user.name.split(' ')[0]}</span>
              </span>
              <button className="btn-secondary" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">
                Log in
              </Link>
              <Link to="/register" className="btn-primary">
                Sign up
              </Link>
            </>
          )}
        </div>

        <button
          className="rounded p-2 text-gray-600 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
        >
          ☰
        </button>
      </nav>

      {open && (
        <div className="flex flex-col gap-4 border-t border-gray-200 px-4 py-4 md:hidden">
          {links}
          {user ? (
            <button className="btn-secondary" onClick={handleLogout}>
              Log out
            </button>
          ) : (
            <div className="flex gap-2">
              <Link to="/login" className="btn-secondary flex-1" onClick={() => setOpen(false)}>
                Log in
              </Link>
              <Link to="/register" className="btn-primary flex-1" onClick={() => setOpen(false)}>
                Sign up
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
