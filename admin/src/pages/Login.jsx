import axios from 'axios'
import React, { useContext, useState, useEffect } from 'react'
import { DoctorContext } from '../context/DoctorContext'
import { AdminContext } from '../context/AdminContext'
import { toast } from 'react-toastify'

const Login = () => {

  const [state, setState] = useState('Admin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const backendUrl = import.meta.env.VITE_BACKEND_URL
  console.log("Backend URL:", backendUrl);

  const { setDToken } = useContext(DoctorContext)
  const { setAToken, updateTokens } = useContext(AdminContext)

  // Check for tokens in URL params on load (for OAuth flows)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const accessToken = params.get('accessToken');
    const refreshToken = params.get('refreshToken');
    
    if (accessToken && refreshToken) {
      console.log("Found tokens in URL - handling OAuth callback");
      updateTokens(accessToken, refreshToken);
      window.location.href = '/admin';
    }
  }, [updateTokens]);

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      if (state === 'Admin') {
        console.log(`Attempting admin login for ${email} with password length: ${password.length}`);
        
        // Log the payload being sent
        const payload = { email, password };
        console.log('Sending payload:', { email, passwordLength: password.length });
        
        const { data } = await axios.post(`${backendUrl}/api/admin/login`, payload);
        console.log("Admin login response:", data);
        
        if (data.success) {
          // Extract token data from the response
          let accessToken, refreshToken;
          
          if (data.data && data.data.tokens) {
            // New token format
            accessToken = data.data.tokens.accessToken;
            refreshToken = data.data.tokens.refreshToken;
          } else {
            // Legacy token format
            accessToken = data.accessToken || data.token;
            refreshToken = data.refreshToken;
          }
          
          console.log("Extracted tokens:", { 
            hasAccessToken: !!accessToken, 
            hasRefreshToken: !!refreshToken 
          });
          
          if (!accessToken) {
            throw new Error('Invalid token received from server');
          }
          
          // Update context and local storage
          updateTokens(accessToken, refreshToken);
          toast.success(data.message || 'Login successful!');
          
          // Redirect to admin dashboard
          window.location.href = '/admin';
        } else {
          toast.error(data.message || "Login failed");
        }
      } else {
        // Doctor login logic
        const { data } = await axios.post(`${backendUrl}/api/doctor/login`, { email, password });
        if (data.success) {
          setDToken(data.token);
          localStorage.setItem('dToken', data.token);
          toast.success("Login successful!");
          window.location.href = '/doctor';
        } else {
          toast.error(data.message);
        }
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error(error.response?.data?.message || error.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmitHandler} className='min-h-[80vh] flex items-center'>
      <div className='flex flex-col gap-3 m-auto items-start p-8 min-w-[340px] sm:min-w-96 border rounded-xl text-[#5E5E5E] text-sm shadow-lg'>
        <p className='text-2xl font-semibold m-auto'><span className='text-primary'>{state}</span> Login</p>
        <div className='w-full '>
          <p>Email</p>
          <input onChange={(e) => setEmail(e.target.value)} value={email} className='border border-[#DADADA] rounded w-full p-2 mt-1' type="email" required />
        </div>
        <div className='w-full '>
          <p>Password</p>
          <input onChange={(e) => setPassword(e.target.value)} value={password} className='border border-[#DADADA] rounded w-full p-2 mt-1' type="password" required />
        </div>
        <button 
          className={`bg-primary text-white w-full py-2 rounded-md text-base ${loading ? 'opacity-70 cursor-not-allowed' : ''}`} 
          disabled={loading}
        >
          {loading ? "Logging in..." : "Login"}
        </button>
        {
          state === 'Admin'
            ? <p>Doctor Login? <span onClick={() => setState('Doctor')} className='text-primary underline cursor-pointer'>Click here</span></p>
            : <p>Admin Login? <span onClick={() => setState('Admin')} className='text-primary underline cursor-pointer'>Click here</span></p>
        }
      </div>
    </form>
  )
}

export default Login