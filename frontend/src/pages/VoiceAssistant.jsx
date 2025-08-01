import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const VoiceAssistant = () => {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [response, setResponse] = useState('');
    const navigate = useNavigate();

    let recognition = null;

    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
            recognition = new window.webkitSpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = true;

            recognition.onresult = (event) => {
                const last = event.results.length - 1;
                const command = event.results[last][0].transcript.toLowerCase();
                setTranscript(command);
                handleCommand(command);
            };

            recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                setIsListening(false);
            };
        }
    }, []);

    const handleCommand = async (command) => {
        // Basic navigation commands
        if (command.includes('go to home')) {
            navigate('/');
        } else if (command.includes('book appointment') || command.includes('see doctors')) {
            navigate('/doctors');
        } else if (command.includes('my appointments')) {
            navigate('/my-appointments');
        } else if (command.includes('my profile')) {
            navigate('/my-profile');
        }
        
        // Process other commands through backend
        try {
            const { data } = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/voice-assistant`, { command });
            setResponse(data.response);
            // Text to speech
            const speech = new SpeechSynthesisUtterance(data.response);
            window.speechSynthesis.speak(speech);
        } catch (error) {
            console.error('Error processing command:', error);
        }
    };

    const toggleListening = () => {
        if (isListening) {
            recognition.stop();
        } else {
            recognition.start();
        }
        setIsListening(!isListening);
    };

    return (
        <div className="min-h-[80vh] flex flex-col items-center justify-center p-8">
            <div className="w-full max-w-2xl bg-white rounded-xl shadow-lg p-8">
                <h1 className="text-3xl font-semibold text-center mb-8">Voice Assistant</h1>
                
                <div className="flex justify-center mb-8">
                    <button
                        onClick={toggleListening}
                        className={`p-4 rounded-full ${
                            isListening 
                                ? 'bg-red-500 hover:bg-red-600' 
                                : 'bg-primary hover:bg-blue-600'
                        } text-white transition-colors`}
                    >
                        {isListening ? 'Stop Listening' : 'Start Listening'}
                    </button>
                </div>

                <div className="space-y-4">
                    <div className="p-4 bg-gray-50 rounded-lg">
                        <h2 className="font-medium mb-2">You said:</h2>
                        <p className="text-gray-700">{transcript || 'Waiting for voice input...'}</p>
                    </div>

                    {response && (
                        <div className="p-4 bg-blue-50 rounded-lg">
                            <h2 className="font-medium mb-2">Assistant response:</h2>
                            <p className="text-gray-700">{response}</p>
                        </div>
                    )}
                </div>

                <div className="mt-8">
                    <h3 className="font-medium mb-4">Try saying:</h3>
                    <ul className="list-disc list-inside space-y-2 text-gray-600">
                        <li>"Go to home"</li>
                        <li>"Book appointment" or "See doctors"</li>
                        <li>"Show my appointments"</li>
                        <li>"Open my profile"</li>
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default VoiceAssistant; 