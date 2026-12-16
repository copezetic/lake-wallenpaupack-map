"""Signup HTML shared by the public guides and visitor page."""
FORM = '''<section id="weekly" aria-labelledby="weekly-title">
<div><h2 id="weekly-title">This Weekend at Wally</h2>
<p>Five things to do around Lake Wallenpaupack, in your inbox on Thursdays.</p></div>
<form method="post" action="https://wallymap-activity.dewitt-bf3.workers.dev/subscribe">
<label for="weekly-email">Email address</label>
<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="wm-trap">
<div><input id="weekly-email" name="email" type="email" placeholder="you@example.com" autocomplete="email" maxlength="254" required>
<button type="submit">Sign me up</button></div>
<small>Free weekly email from WallyMap. We’ll only use your address for this list. Unsubscribe anytime.</small>
<p role="status"></p></form></section>'''
STYLES = '<link rel="stylesheet" href="/weekly.css">'
SCRIPT = '<script defer src="/growth.js"></script>'
