import { Outlet } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';

function AdminLayout() {
  return (
    <div className="App bg-swoosh-black min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-grow">
        <Outlet />
      </main>
    </div>
  );
}

export default AdminLayout;
