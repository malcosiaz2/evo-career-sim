import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q')?.trim();
  if (!query || query.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const url = `https://liquipedia.net/fighters/api.php?action=opensearch&search=${encodeURIComponent(
      query
    )}&limit=8&namespace=0&format=json`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'EvoCareerSimulator/1.0 (https://github.com/evo-career-sim)',
        Accept: 'application/json',
      },
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { results: [], error: `Liquipedia returned status ${res.status}` },
        { status: 200 }
      );
    }

    const data = (await res.json()) as [string, string[], string[], string[]];
    const titles = data[1] ?? [];
    const descriptions = data[2] ?? [];
    const links = data[3] ?? [];

    const results = titles.map((title, idx) => ({
      title,
      description: descriptions[idx] || 'Liquipedia Fighters Wiki entry',
      url: links[idx] || `https://liquipedia.net/fighters/${encodeURIComponent(title)}`,
    }));

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json(
      { results: [], error: 'Could not reach Liquipedia API right now' },
      { status: 200 }
    );
  }
}
