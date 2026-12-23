import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import {
  decryptText,
  hmacEmailLookup,
  verifyPassword,
} from '@/lib/crypto';
import { getUsersCollection, recordSecurityEvent } from '@/lib/mongodb';

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60 * 24 * 14, // 14 days
  },
  pages: {
    signIn: '/login',
    newUser: '/signup',
  },
  providers: [
    Credentials({
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email =
          typeof credentials?.email === 'string' ? credentials.email.trim().toLowerCase() : '';
        const password =
          typeof credentials?.password === 'string' ? credentials.password : '';

        if (!email || !password) return null;

        const users = await getUsersCollection();
        const emailHash = hmacEmailLookup(email);
        const user = await users.findOne({ emailHash });
        if (!user || !user._id) return null;

        const valid = await verifyPassword(password, user.passwordHash);
        if (!valid) return null;

        const userId = user._id.toHexString();
        const decryptedEmail = decryptText(user.emailEnc);
        const decryptedName = decryptText(user.nameEnc);

        await users.updateOne(
          { _id: user._id },
          { $set: { lastLoginAt: new Date() } }
        );
        await recordSecurityEvent(userId, 'login', 'Signed in with encrypted session');

        return {
          id: userId,
          email: decryptedEmail,
          name: decryptedName,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;
      }
      if (trigger === 'update' && session?.name) {
        token.name = session.name;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = String(token.id);
        if (typeof token.name === 'string') session.user.name = token.name;
        if (typeof token.email === 'string') session.user.email = token.email;
      }
      return session;
    },
  },
});

