import { MessageCircle } from "lucide-react";

export function AuthStory() {
  return (
    <section className="auth-story">
      <div className="brand">
        <span className="brand-mark">
          <MessageCircle size={19} fill="currentColor" />
        </span>
        loopline
      </div>

      <div>
        <span className="eyebrow">
          CUSTOMER CONVERSATIONS, THOUGHTFULLY HANDLED
        </span>
        <h1>Make every conversation count.</h1>
        <p>A calmer workspace for the conversations that grow your business.</p>

        <blockquote>
          “It feels like our whole team finally knows what’s happening with our
          customers.”
          <small>Maya Rivera · Customer experience lead</small>
        </blockquote>
      </div>

      <small>Demo workspace · No account required</small>
    </section>
  );
}
