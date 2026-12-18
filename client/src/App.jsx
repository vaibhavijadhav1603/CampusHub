import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import CourseDetail from './pages/CourseDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';
import MyLearning from './pages/MyLearning';
import CoursePlayer from './pages/CoursePlayer';
import InstructorDashboard from './pages/instructor/InstructorDashboard';
import CourseEditor from './pages/instructor/CourseEditor';
import AdminPanel from './pages/admin/AdminPanel';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/courses" element={<Catalog />} />
        <Route path="/courses/:slug" element={<CourseDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/learn/:slug" element={<CoursePlayer />} />
          <Route element={<RoleRoute roles={['STUDENT']} />}>
            <Route path="/my-learning" element={<MyLearning />} />
          </Route>
          <Route element={<RoleRoute roles={['INSTRUCTOR']} />}>
            <Route path="/instructor" element={<InstructorDashboard />} />
            <Route path="/instructor/courses/new" element={<CourseEditor />} />
            <Route path="/instructor/courses/:id/edit" element={<CourseEditor />} />
          </Route>
          <Route element={<RoleRoute roles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminPanel />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
