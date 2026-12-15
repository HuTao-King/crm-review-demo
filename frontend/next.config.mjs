const api = process.env.REVIEW_API_URL || 'http://api:8000';

export default {
  output: 'standalone',
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: api + '/:path*' }];
  },
};
