// Voice Assistant Controller
const processCommand = async (req, res) => {
    try {
        const { command } = req.body;
        let response = '';

        // Process different voice commands
        if (command.includes('hello') || command.includes('hi')) {
            response = 'Hello! How can I help you today?';
        }
        else if (command.includes('book appointment') || command.includes('see doctor')) {
            response = 'I can help you book an appointment. Please visit the doctors page to see available doctors.';
        }
        else if (command.includes('my appointments')) {
            response = 'I will show you your appointments. Redirecting to appointments page.';
        }
        else if (command.includes('profile')) {
            response = 'Opening your profile page.';
        }
        else if (command.includes('help')) {
            response = 'I can help you navigate the website, book appointments, and check your profile. Try saying commands like "book appointment", "my appointments", or "open profile".';
        }
        else {
            response = 'I did not understand that command. Please try again or say "help" for available commands.';
        }

        res.json({ success: true, response });
    } catch (error) {
        console.error('Voice assistant error:', error);
        res.json({ success: false, message: error.message });
    }
};

export { processCommand }; 