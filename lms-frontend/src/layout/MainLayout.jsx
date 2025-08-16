import { Outlet } from 'react-router'
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';

const MainLayout = () => {
  return (
    <>
      <Navbar/>
      <main className="min-h-screen container mx-auto px-4 py-6">
        <Outlet />
      </main>
      <Footer/>
    </>
  )
}

export default MainLayout