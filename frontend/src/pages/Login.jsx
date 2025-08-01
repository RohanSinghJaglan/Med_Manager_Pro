import React, { useState, useEffect } from "react";
import { AppContext } from "../context/AppContext";
import axios from "axios";
import { toast } from "react-toastify";
import { useNavigate, useSearchParams, Link } from "react-router-dom";

const Login = () => {
    const { updateTokens, loadUserProfileData, setUserData } = React.useContext(AppContext);
    const [state, setState] = useState("Login");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [showOtpLogin, setShowOtpLogin] = useState(false);
    const [phone, setPhone] = useState("");
    const [otp, setOtp] = useState("");
    const [otpSent, setOtpSent] = useState(false);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const handleGoogleSignIn = () => {
        window.location.href = `${import.meta.env.VITE_BACKEND_URL}/api/auth/google`;
    };

    useEffect(() => {
        const token = searchParams.get("token");
        const refreshToken = searchParams.get("refreshToken");
        const error = searchParams.get("error");

        if (error) {
            toast.error(error);
            return;
        }

        if (token && refreshToken) {
            try {
                updateTokens(token, refreshToken);
                loadUserProfileData();
                navigate("/");
                toast.success("Successfully logged in with Google!");
            } catch (error) {
                console.error("Error handling Google auth callback:", error);
                toast.error("Failed to complete Google authentication");
            }
        }
    }, [searchParams, updateTokens, loadUserProfileData, navigate]);

    const handleOtpSend = async () => {
        if (!phone) {
            toast.error("Please enter your phone number");
            return;
        }

        setLoading(true);
        try {
            const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/user/send-otp`, { phone });
            if (response.data.success) {
                setOtpSent(true);
                toast.success("OTP sent successfully!");
      } else {
                toast.error(response.data.message || "Failed to send OTP");
            }
        } catch (error) {
            console.error("Error sending OTP:", error);
            toast.error(error.response?.data?.message || "Failed to send OTP");
        } finally {
            setLoading(false);
        }
    };

    const handleOtpVerify = async () => {
        if (!phone || !otp) {
            toast.error("Please enter both phone number and OTP");
            return;
        }

        setLoading(true);
        try {
            const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/user/verify-otp`, { phone, otp });
            
            if (response.data.success) {
                // Extract token data from response
                const { accessToken, refreshToken } = response.data.data?.tokens || {};
                const userData = response.data.data?.user;
                
                if (!accessToken || !refreshToken) {
                    throw new Error("Invalid token data received");
                }
                
                // Update context with new tokens and user data
                updateTokens(accessToken, refreshToken);
                if (userData) {
                    setUserData(userData);
                }
                
                toast.success("Login successful!");
                navigate("/");
            } else {
                toast.error(response.data.message || "Invalid OTP");
            }
        } catch (error) {
            console.error("Error verifying OTP:", error);
            toast.error(error.response?.data?.message || "Failed to verify OTP");
        } finally {
            setLoading(false);
        }
    };

    const onSubmitHandler = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const endpoint = state === "Sign Up" 
                ? `${import.meta.env.VITE_BACKEND_URL}/api/user/register`
                : `${import.meta.env.VITE_BACKEND_URL}/api/user/login`;

            const payload = state === "Sign Up" 
                ? { name, email, password }
                : { email, password };

            console.log('Sending request to:', endpoint);
            console.log('With payload:', { ...payload, password: '***' });

            const response = await axios.post(endpoint, payload);
            console.log('Response:', response.data);

            if (response.data.success) {
                // Extract tokens and user data from response
                const { accessToken, refreshToken, user } = response.data.data?.tokens 
                    ? { 
                        accessToken: response.data.data.tokens.accessToken,
                        refreshToken: response.data.data.tokens.refreshToken,
                        user: response.data.data.user
                      }
                    : response.data;

                console.log('Parsed from response:', { 
                    hasAccessToken: !!accessToken, 
                    hasRefreshToken: !!refreshToken,
                    hasUserData: !!user
                });

                // Validate that we have the required data
                if (!accessToken || !refreshToken) {
                    console.error('Missing token data in response:', response.data);
                    throw new Error("Invalid token data received from server");
                }

                // Update tokens and user data in context
                updateTokens(accessToken, refreshToken);
                if (user) {
                    setUserData(user);
                }

                toast.success(response.data.message || "Authentication successful!");
                navigate("/");
            } else {
                throw new Error(response.data.message || "Authentication failed");
            }
        } catch (error) {
            console.error("Authentication error:", error);
            console.error("Full error object:", {
                message: error.message,
                response: error.response ? {
                    status: error.response.status,
                    statusText: error.response.statusText,
                    data: error.response.data
                } : 'No response data',
                request: error.request ? 'Request was made but no response received' : 'No request made'
            });
            
            let errorMessage;
            
            if (error.response?.data?.message) {
                // Error message from server
                errorMessage = error.response.data.message;
            } else if (error.response?.data?.error) {
                // Fallback for old error format
                errorMessage = error.response.data.error;
            } else if (error.message) {
                // Error from frontend (like from our validation)
                errorMessage = error.message;
            } else {
                // Generic fallback
                errorMessage = "Authentication failed. Please try again.";
            }
            
            toast.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 py-6 px-4 sm:px-6 lg:px-8">
            <div className="max-w-sm w-full space-y-6 bg-white p-8 rounded-lg shadow-sm">
                <div>
                    <h2 className="text-center text-2xl font-bold text-gray-900">
                        {showOtpLogin ? "Login with OTP" : (state === "Sign Up" ? "Create your account" : "Sign in to your account")}
                    </h2>
                </div>

                {!showOtpLogin ? (
                    <>
                        <form className="mt-6 space-y-4" onSubmit={onSubmitHandler}>
                            <div className="space-y-4">
                                {state === "Sign Up" && (
                                    <div>
                                        <label htmlFor="name" className="sr-only">Name</label>
                                        <input
                                            id="name"
                                            name="name"
                                            type="text"
                                            required
                                            className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                                            placeholder="Name"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                        />
                                    </div>
                                )}
                                <div>
                                    <label htmlFor="email" className="sr-only">Email address</label>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        autoComplete="email"
                                        required
                                        className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                                        placeholder="Email address"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="password" className="sr-only">Password</label>
                                    <input
                                        id="password"
                                        name="password"
                                        type="password"
                                        autoComplete="current-password"
                                        required
                                        className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                                        placeholder="Password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                    />
        </div>
        </div>

                            <div>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
                                >
                                    {loading ? "Processing..." : state}
                                </button>
      </div>
    </form>

                        <div className="relative">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-200"></div>
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                                <span className="px-2 bg-white text-gray-500">Or continue with</span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3">
                            <button
                                type="button"
                                onClick={handleGoogleSignIn}
                                className="w-full flex items-center justify-center gap-2 py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
                            >
                                <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google logo" className="h-5 w-5" />
                                <span>Sign in with Google</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowOtpLogin(true)}
                                className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
                            >
                                Login with OTP
                            </button>
                        </div>

                        <div className="text-center text-sm">
                            <button
                                type="button"
                                onClick={() => setState(state === "Sign Up" ? "Login" : "Sign Up")}
                                className="font-medium text-primary hover:text-primary/90"
                            >
                                {state === "Sign Up" ? "Already have an account? Sign in" : "Don't have an account? Sign up"}
                            </button>
                        </div>
                    </>
                ) : (
                    <div className="mt-6 space-y-4">
                        <div>
                            <label htmlFor="phone" className="sr-only">Phone number</label>
                            <input
                                id="phone"
                                name="phone"
                                type="tel"
                                required
                                className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                                placeholder="Phone number"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                            />
                        </div>
                        {otpSent && (
                            <div>
                                <label htmlFor="otp" className="sr-only">OTP</label>
                                <input
                                    id="otp"
                                    name="otp"
                                    type="text"
                                    required
                                    className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                                    placeholder="Enter OTP"
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value)}
                                />
                            </div>
                        )}

                        <div>
                            <button
                                type="button"
                                onClick={otpSent ? handleOtpVerify : handleOtpSend}
                                disabled={loading}
                                className="w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
                            >
                                {loading ? "Processing..." : (otpSent ? "Verify OTP" : "Send OTP")}
                            </button>
                        </div>

                        <div className="text-center">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowOtpLogin(false);
                                    setOtpSent(false);
                                    setOtp("");
                                    setPhone("");
                                }}
                                className="text-sm font-medium text-primary hover:text-primary/90"
                            >
                                Back to password login
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Login;