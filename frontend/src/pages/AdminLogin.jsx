import React, { useContext, useEffect, useState } from 'react';
import { AppContext } from '../context/AppContext';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useNavigate, useSearchParams } from 'react-router-dom';

const AdminLogin = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { backendUrl, adminToken, setAdminToken } = useContext(AppContext);

    // Handle Google Sign-In
    const handleGoogleSignIn = () => {
        window.location.href = `${import.meta.env.VITE_BACKEND_URL}/api/admin/auth/google`;
    };

    // Handle token from URL
    useEffect(() => {
        const tokenFromUrl = searchParams.get('token');
        const errorFromUrl = searchParams.get('error');
        
        if (tokenFromUrl) {
            localStorage.setItem('adminToken', tokenFromUrl);
            setAdminToken(tokenFromUrl);
            navigate('/admin/dashboard');
        } else if (errorFromUrl) {
            toast.error(errorFromUrl);
        }
    }, [searchParams]);

    const onSubmitHandler = async (event) => {
        event.preventDefault();
        try {
            const { data } = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/admin/login`, { email, password });
            if (data.success) {
                localStorage.setItem('adminToken', data.token);
                setAdminToken(data.token);
                navigate('/admin/dashboard');
            } else {
                toast.error(data.message);
            }
        } catch (error) {
            toast.error('Login failed. Please try again.');
        }
    };

    useEffect(() => {
        if (adminToken) {
            navigate('/admin/dashboard');
        }
    }, [adminToken]);

    return (
        <form onSubmit={onSubmitHandler} className='min-h-[80vh] flex items-center'>
            <div className='flex flex-col gap-3 m-auto items-start p-8 min-w-[340px] sm:min-w-96 border rounded-xl text-[#5E5E5E] text-sm shadow-lg'>
                <p className='text-2xl font-semibold'>Admin Login</p>
                <p>Please log in to access admin dashboard</p>
                
                <div className='w-full'>
                    <p>Email</p>
                    <input 
                        onChange={(e) => setEmail(e.target.value)} 
                        value={email} 
                        className='border border-[#DADADA] rounded w-full p-2 mt-1' 
                        type="email" 
                        required 
                    />
                </div>
                
                <div className='w-full'>
                    <p>Password</p>
                    <input 
                        onChange={(e) => setPassword(e.target.value)} 
                        value={password} 
                        className='border border-[#DADADA] rounded w-full p-2 mt-1' 
                        type="password" 
                        required 
                    />
                </div>
                
                <button className='bg-primary text-white w-full py-2 my-2 rounded-md text-base'>
                    Login as Admin
                </button>

                {/* Google Sign-In Button */}
                <div className='w-full flex flex-col items-center gap-2'>
                    <div className='w-full h-[1px] bg-gray-200'></div>
                    <p className='text-gray-500'>Or continue with</p>
                    <button 
                        type="button"
                        onClick={handleGoogleSignIn}
                        className='flex items-center justify-center gap-2 w-full py-2 border rounded-md hover:bg-gray-50 transition-colors'
                    >
                        <img src="https://www.google.com/favicon.ico" alt="Google" className='w-5 h-5' />
                        <span>Sign in with Google</span>
                    </button>
                </div>
            </div>
        </form>
    );
};

export default AdminLogin; 