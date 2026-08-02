export default function TypingIndicator() {

  return (

    <div className="flex">

      <div className="rounded-2xl bg-slate-800 px-4 py-3">

        <div className="flex items-center gap-2">

          <span className="h-2 w-2 animate-bounce rounded-full bg-cyan-400"></span>

          <span className="h-2 w-2 animate-bounce rounded-full bg-cyan-400 [animation-delay:150ms]"></span>

          <span className="h-2 w-2 animate-bounce rounded-full bg-cyan-400 [animation-delay:300ms]"></span>

        </div>

      </div>

    </div>

  );

}
