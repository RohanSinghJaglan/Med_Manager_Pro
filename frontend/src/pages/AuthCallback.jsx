import React, { useEffect, useContext, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppContext } from '../context/AppContext';
import { toast } from 'react-toastify';

const AuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { updateTokens } = useContext(AppContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        const accessToken = searchParams.get('accessToken');
        const refreshToken = searchParams.get('refreshToken');
        const userData = searchParams.get('user');
        const error = searchParams.get('error');

        if (error) {
          setError(error);
          toast.error(error);
          navigate('/login');
          return;
        }

        if (!accessToken || !refreshToken) {
          setError('Authentication failed: Missing tokens');
          toast.error('Authentication failed. Please try again.');
          navigate('/login');
          return;
        }

        // Update tokens and user data
        updateTokens(accessToken, refreshToken);
        
        if (userData) {
          try {
            const parsedUserData = JSON.parse(decodeURIComponent(userData));
            localStorage.setItem('userData', JSON.stringify(parsedUserData));
          } catch (parseError) {
            console.error('Error parsing user data:', parseError);
          }
        }

        toast.success('Successfully logged in!');
        navigate('/');
      } catch (err) {
        console.error('Auth callback error:', err);
        setError(err.message || 'Authentication failed');
        toast.error('Authentication failed. Please try again.');
        navigate('/login');
      } finally {
        setLoading(false);
      }
    };

    handleAuthCallback();
  }, [searchParams, navigate, updateTokens]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Authenticating...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-2xl mb-4">Authentication Error</div>
          <p className="text-gray-600">{error}</p>
          <button
            onClick={() => navigate('/login')}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  return null;
};

export default AuthCallback; 