export default function handler(req: any, res: any) {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || 'localhost:3000';
  const origin = `${proto}://${host}`;

  const manifest = {
    url: origin,
    name: 'KMS-100 Forum — Слёт городских сообществ',
    icon: `${origin}/logo.png`,
    aboutUrl: `${origin}/`,
    termsOfUseUrl: `${origin}/`,
  };

  res.status(200).json(manifest);
}
