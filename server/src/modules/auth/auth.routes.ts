import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { authService } from './auth.service';
import { requireAuth } from '../../middleware/auth.middleware';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const registerSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  companyName: z.string().optional(),
});

const verifyEmailSchema = z.object({
  token: z.string().min(10),
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(6),
});

export async function authRoutes(app: FastifyInstance) {
  /**
   * POST /api/v1/auth/register
   * Commercial Self-Serve Registration with Brute-Force Rate Limiting
   */
  app.post('/api/v1/auth/register', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '1 minute',
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parseResult = registerSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: 'Invalid registration inputs',
        details: parseResult.error.format(),
      });
    }

    const { fullName, email, password, companyName } = parseResult.data;
    const ipAddress = request.ip;
    const userAgent = request.headers['user-agent'];

    const { user, tenant, token, expiresAt, verificationToken } = await authService.register(
      { fullName, email, password, companyName },
      ipAddress,
      userAgent
    );

    reply.setCookie('leadpulse_session', token, {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: expiresAt,
    });

    return reply.status(201).send({
      success: true,
      user,
      tenant,
      token,
      verificationToken,
      expiresAt: expiresAt.toISOString(),
      message: 'Account successfully registered.',
    });
  });

  /**
   * POST /api/v1/auth/login
   * Login with Brute-Force Rate Limiting (Max 10 attempts/min)
   */
  app.post('/api/v1/auth/login', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '1 minute',
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parseResult = loginSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: 'Invalid email or password format',
        details: parseResult.error.format(),
      });
    }

    const { email, password } = parseResult.data;
    const ipAddress = request.ip;
    const userAgent = request.headers['user-agent'];

    const { user, token, expiresAt } = await authService.login(email, password, ipAddress, userAgent);

    reply.setCookie('leadpulse_session', token, {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: expiresAt,
    });

    return reply.status(200).send({
      success: true,
      user,
      token,
      expiresAt: expiresAt.toISOString(),
    });
  });

  /**
   * POST /api/v1/auth/logout
   */
  app.post('/api/v1/auth/logout', { preHandler: [requireAuth] }, async (request: FastifyRequest, reply: FastifyReply) => {
    let token = request.cookies?.leadpulse_session;
    if (!token && request.headers.authorization) {
      const parts = request.headers.authorization.split(' ');
      if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
        token = parts[1];
      }
    }

    if (token) {
      await authService.logout(token);
    }

    reply.clearCookie('leadpulse_session', { path: '/' });

    return reply.status(200).send({
      success: true,
      message: 'Logged out successfully',
    });
  });

  /**
   * GET /api/v1/auth/me
   */
  app.get('/api/v1/auth/me', { preHandler: [requireAuth] }, async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send({
      success: true,
      user: request.user,
    });
  });

  /**
   * POST /api/v1/auth/verify-email
   */
  app.post('/api/v1/auth/verify-email', async (request: FastifyRequest, reply: FastifyReply) => {
    const parseResult = verifyEmailSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        details: parseResult.error.format(),
      });
    }

    const result = await authService.verifyEmail(parseResult.data.token);
    return reply.status(200).send(result);
  });

  /**
   * POST /api/v1/auth/forgot-password
   * Rate limited to prevent enumeration/abuse (Max 5/min)
   */
  app.post('/api/v1/auth/forgot-password', {
    config: {
      rateLimit: {
        max: 5,
        timeWindow: '1 minute',
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parseResult = forgotPasswordSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        details: parseResult.error.format(),
      });
    }

    const result = await authService.forgotPassword(parseResult.data.email);
    return reply.status(200).send(result);
  });

  /**
   * POST /api/v1/auth/reset-password
   */
  app.post('/api/v1/auth/reset-password', async (request: FastifyRequest, reply: FastifyReply) => {
    const parseResult = resetPasswordSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        details: parseResult.error.format(),
      });
    }

    const result = await authService.resetPassword(parseResult.data.token, parseResult.data.password);
    return reply.status(200).send(result);
  });
}
