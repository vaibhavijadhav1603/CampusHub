import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchCourses } from '../api/courses';
import { CourseGrid } from '../components/CourseCard';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import { CATEGORIES, LEVELS } from '../utils/format';

// Price presets -> min/max in paise sent to the API.
const PRICE_FILTERS = {
  free: { maxPrice: 0 },
  paid: { minPrice: 1 },
  under500: { minPrice: 1, maxPrice: 50000 },
  over500: { minPrice: 50000 },
};

export default function Catalog() {
  // Filters live in the URL, so a filtered catalog can be bookmarked or shared.
  const [params, setParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(params.get('search') ?? '');

  const filters = {
    search: params.get('search') || undefined,
    category: params.get('category') || undefined,
    level: params.get('level') || undefined,
    price: params.get('price') || '',
    sort: params.get('sort') || 'newest',
    page: Number(params.get('page')) || 1,
  };

  function setFilter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page'); // new filter -> back to page 1
    setParams(next);
  }

  // Debounce: only search 400ms after the user stops typing.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('search') ?? '') !== searchInput.trim())
        setFilter('search', searchInput.trim());
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const { price, ...rest } = filters;
  const query = { ...rest, ...PRICE_FILTERS[price], limit: 12 };

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ['courses', query],
    queryFn: () => fetchCourses(query),
    placeholderData: keepPreviousData, // keep old results visible while the next page loads
  });

  const hasFilters = filters.search || filters.category || filters.level || filters.price;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="text-3xl font-bold text-gray-900">Explore courses</h1>

      <div className="card mt-6 grid gap-3 p-4 md:grid-cols-5">
        <input
          className="input md:col-span-2"
          placeholder="Search courses..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select
          className="input"
          value={filters.category ?? ''}
          onChange={(e) => setFilter('category', e.target.value)}
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          className="input"
          value={filters.level ?? ''}
          onChange={(e) => setFilter('level', e.target.value)}
        >
          <option value="">All levels</option>
          {LEVELS.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={filters.price}
          onChange={(e) => setFilter('price', e.target.value)}
        >
          <option value="">Any price</option>
          <option value="free">Free</option>
          <option value="paid">Paid</option>
          <option value="under500">Under ₹500</option>
          <option value="over500">₹500 and above</option>
        </select>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {data ? `${data.meta.total} course${data.meta.total === 1 ? '' : 's'}` : ' '}
          {isFetching && !isLoading && ' · updating...'}
        </p>
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor="sort" className="text-gray-500">
            Sort by
          </label>
          <select
            id="sort"
            className="input w-auto"
            value={filters.sort}
            onChange={(e) => setFilter('sort', e.target.value)}
          >
            <option value="newest">Newest</option>
            <option value="rating">Highest rated</option>
            <option value="price">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </div>
      </div>

      <div className="mt-4">
        {isError ? (
          <EmptyState
            icon="⚠️"
            title="Couldn't load courses"
            message="Please try again in a moment."
          />
        ) : !isLoading && data.data.length === 0 ? (
          <EmptyState
            icon="🔍"
            title="No courses found"
            message="Try a different search or remove some filters."
            action={
              hasFilters && (
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setSearchInput('');
                    setParams({});
                  }}
                >
                  Clear filters
                </button>
              )
            }
          />
        ) : (
          <CourseGrid courses={data?.data ?? []} isLoading={isLoading} />
        )}
      </div>

      {data && (
        <Pagination
          page={data.meta.page}
          totalPages={data.meta.totalPages}
          onChange={(p) => setFilter('page', String(p))}
        />
      )}
    </div>
  );
}
