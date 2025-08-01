// import passport from 'passport';
// import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
// import userModel from '../models/userModel.js';
// import dotenv from 'dotenv';
// dotenv.config();

// passport.use(new GoogleStrategy({
//     clientID: process.env.GOOGLE_CLIENT_ID,
//     clientSecret: process.env.GOOGLE_CLIENT_SECRET,
//     callbackURL: process.env.GOOGLE_CALLBACK_URL,
//     scope: ['profile', 'email']
// }, async (accessToken, refreshToken, profile, done) => {
//     try {
//         let user = await userModel.findOne({
//             $or: [
//                 { email: profile.emails[0].value },
//                 { googleId: profile.id }
//             ]
//         });

//         if (!user) {
//             user = await userModel.create({
//                 name: profile.displayName,
//                 email: profile.emails[0].value,
//                 image: profile.photos[0].value,
//                 googleId: profile.id,
//                 password: 'google-oauth-' + Math.random().toString(36).slice(-8),
//                 phone: 'pending'
//             });
//         } else if (!user.googleId) {
//             user.googleId = profile.id;
//             await user.save();
//         }

//         return done(null, user);
//     } catch (error) {
//         return done(error, null);
//     }
// }));

// passport.serializeUser((user, done) => {
//     done(null, user.id);
// });

// passport.deserializeUser(async (id, done) => {
//     try {
//         const user = await userModel.findById(id);
//         done(null, user);
//     } catch (error) {
//         done(error, null);
//     }
// });

// export default passport; 
import dotenv from 'dotenv';
import userModel from '../models/userModel.js';
import passportGoogle from 'passport-google-oauth20';
dotenv.config();

// In ES modules, we need to adapt to how passport-google-oauth20 exports its strategy
const GoogleStrategy = passportGoogle.Strategy || passportGoogle.default || passportGoogle;

const configurePassport = (passport) => {
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL,
        scope: ['profile', 'email']
    }, async (accessToken, refreshToken, profile, done) => {
        try {
            let user = await userModel.findOne({
                $or: [
                    { email: profile.emails[0].value },
                    { googleId: profile.id }
                ]
            });

            if (!user) {
                user = await userModel.create({
                    name: profile.displayName,
                    email: profile.emails[0].value,
                    image: profile.photos[0].value,
                    googleId: profile.id,
                    password: 'google-oauth-' + Math.random().toString(36).slice(-8),
                    phone: 'pending'
                });
            } else if (!user.googleId) {
                user.googleId = profile.id;
                await user.save();
            }

            return done(null, user);
        } catch (error) {
            return done(error, null);
        }
    }));

    passport.serializeUser((user, done) => {
        done(null, user.id);
    });

    passport.deserializeUser(async (id, done) => {
        try {
            const user = await userModel.findById(id);
            done(null, user);
        } catch (error) {
            done(error, null);
        }
    });
};

export default configurePassport;