export default function EstateSubtypeLabel({ subtype, placeholder = 'Не е посочено', note = subtype?.note }) {
  return (
    <span className="block whitespace-pre-line">
      {subtype?.name ?? placeholder}
      {note && (
        <span className="mt-1 block text-[13px] font-normal leading-snug text-gray-600">
          {note}
        </span>
      )}
    </span>
  );
}
