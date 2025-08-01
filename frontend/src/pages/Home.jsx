import React, { useState, useEffect } from 'react'
import Header from '../components/Header'
import SpecialityMenu from '../components/SpecialityMenu'
import TopDoctors from '../components/TopDoctors'
import Banner from '../components/Banner'
import { assets } from '../assets/assets'

const Home = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Test if assets are loading
    try {
      console.log('Loading Home component...');
      console.log('Assets test:', {
        header: assets.header_img,
        logo: assets.logo,
        profiles: assets.group_profiles
      });
      setLoading(false);
    } catch (err) {
      console.error('Assets loading error:', err);
      setError(err.message);
      setLoading(false);
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="bg-red-100 p-4 rounded-lg">
          <p className="text-red-600">Error loading page: {error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="mb-8">
        <Header />
      </div>
      <div className="mb-8">
        <SpecialityMenu />
      </div>
      <div className="mb-8">
        <TopDoctors />
      </div>
      <div className="mb-8">
        <Banner />
      </div>
    </div>
  )
}

export default Home