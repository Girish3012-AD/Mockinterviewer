import Link from 'next/link';

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1rem',
        padding: '2rem',
        textAlign: 'center',
      }}
    >
      <h2>Page Not Found</h2>
      <p>The page you are looking for does not exist.</p>
      <Link href="/" className="btn btn--primary">
        Return Home
      </Link>
    </div>
  );
}
