import { createFileRoute, Link } from "@tanstack/react-router";
import { useApp } from "@/lib/app-state";
import { PHARMACY_EMAIL, PHARMACY_EMAIL_HREF, PHARMACY_PHONE_DISPLAY, PHARMACY_PHONE_HREF } from "@/lib/contact";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Όροι και Προϋποθέσεις | Pharmacy Popi Mylona" },
      { name: "description", content: "Draft terms for using the Pharmacy Popi Mylona online shop, ordering products and contacting the pharmacy." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Terms and Conditions | Pharmacy Popi Mylona" },
      { property: "og:description", content: "Information about using the pharmacy website and placing orders. Draft for review." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Terms,
});

function Terms() {
  const { t, lang } = useApp();
  const sections = [
    {
      title: t("1. Σχετικά με την ιστοσελίδα", "1. About this website"),
      text: t("Η ιστοσελίδα παρουσιάζει το Φαρμακείο Πόπη Μυλωνά και τον ηλεκτρονικό του κατάλογο. Για διευκρινίσεις σχετικά με προϊόντα ή παραγγελίες, επικοινωνήστε με το φαρμακείο στα στοιχεία που αναφέρονται παρακάτω.", "This website presents Pharmacy Popi Mylona and its online catalogue. For questions about products or orders, contact the pharmacy using the details below."),
    },
    {
      title: t("2. Χρήση της ιστοσελίδας και λογαριασμοί", "2. Website use and accounts"),
      text: t("Χρησιμοποιείτε την ιστοσελίδα νόμιμα και παρέχετε ακριβή στοιχεία επικοινωνίας και παραγγελίας. Διατηρείτε τα στοιχεία σύνδεσής σας ιδιωτικά και ενημερώστε το φαρμακείο αν υποψιάζεστε μη εξουσιοδοτημένη χρήση του λογαριασμού σας.", "Use the website lawfully and provide accurate contact and order information. Keep your sign-in details private and notify the pharmacy if you suspect unauthorised use of your account."),
    },
    {
      title: t("3. Πληροφορίες προϊόντων και υγείας", "3. Product and health information"),
      text: t("Οι πληροφορίες προϊόντων δεν αντικαθιστούν την εξατομικευμένη συμβουλή γιατρού ή φαρμακοποιού. Διαβάζετε τη συσκευασία και τις οδηγίες πριν από τη χρήση. Για καταλληλότητα, αλληλεπιδράσεις ή προϊόντα που απαιτούν συνταγή, ζητήστε συμβουλή από το φαρμακείο πριν παραγγείλετε.", "Product information is not a substitute for individual advice from a doctor or pharmacist. Read the packaging and instructions before use. Ask the pharmacy about suitability, interactions or products requiring a prescription before ordering."),
    },
    {
      title: t("4. Παραγγελίες και πληρωμές", "4. Orders and payments"),
      text: t("Ελέγξτε τα προϊόντα, τις ποσότητες, τα στοιχεία παράδοσης και το συνολικό ποσό πριν υποβάλετε παραγγελία. Χρησιμοποιήστε μόνο τις διαθέσιμες επιλογές πληρωμής στο ταμείο. Η έγκριση από πάροχο πληρωμών δεν αποτελεί από μόνη της επιβεβαίωση ολοκλήρωσης· ελέγξτε την επιβεβαίωση παραγγελίας της ιστοσελίδας. Αν δεν εμφανιστεί επιβεβαίωση, επικοινωνήστε μαζί μας πριν επαναλάβετε την πληρωμή.", "Check the products, quantities, delivery details and total before submitting an order. Use only the payment options available at checkout. Payment-provider approval alone does not confirm completion; check the website’s order confirmation. If no confirmation appears, contact us before repeating the payment."),
    },
    {
      title: t("5. Διαθεσιμότητα και παράδοση", "5. Availability and delivery"),
      text: t("Ελέγξτε τις διαθέσιμες επιλογές παραλαβής ή παράδοσης και τυχόν χρεώσεις στο ταμείο. Για επιβεβαίωση διαθεσιμότητας, χρόνου παράδοσης ή αλλαγή στοιχείων, επικοινωνήστε με το φαρμακείο. Δεν παρέχεται εγγύηση συγκεκριμένου χρόνου παράδοσης σε αυτό το προσχέδιο.", "Review the available collection or delivery options and any charges at checkout. Contact the pharmacy to confirm availability, delivery timing or changes to your details. This draft does not promise a specific delivery time."),
    },
    {
      title: t("6. Ακυρώσεις και επιστροφές", "6. Cancellations and returns"),
      text: t("Ακυρώσεις: μπορείτε να ακυρώσετε την παραγγελία σας επικοινωνώντας με το φαρμακείο, αναφέροντας τον αριθμό παραγγελίας, πριν αυτή αποσταλεί ή παραληφθεί. Αν έχετε ήδη πληρώσει, το ποσό επιστρέφεται με τον ίδιο τρόπο πληρωμής. Επιστροφές: δεν δεχόμαστε επιστροφές προϊόντων. Αν λάβετε ελαττωματικό ή λάθος προϊόν, επικοινωνήστε μαζί μας με τον αριθμό παραγγελίας και θα το διορθώσουμε. Ο όρος αυτός δεν περιορίζει τα υποχρεωτικά δικαιώματα που σας παρέχει ο νόμος.", "Cancellations: you can cancel your order by contacting the pharmacy with your order reference before it is dispatched or collected. If you have already paid, the amount is refunded using the same payment method. Returns: we do not accept product returns. If you receive a faulty or incorrect product, contact us with your order reference and we will put it right. This does not limit any mandatory rights the law gives you."),
    },
    {
      title: t("7. Αναθεωρήσεις των όρων", "7. Revisions to these terms"),
      text: t("Αυτό το κείμενο είναι προσχέδιο προς έλεγχο, όχι οριστικοποιημένοι όροι πώλησης. Τα πλήρη νομικά στοιχεία της επιχείρησης, η πολιτική παράδοσης και οι τελικοί όροι πρέπει να επιβεβαιωθούν πριν αντικατασταθεί το προσχέδιο.", "This text is a draft for review, not finalised terms of sale. The business’s full legal details, delivery policy and final terms need confirmation before this draft is replaced."),
    },
  ];

  return (
    <article lang={lang} className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <Link to="/" className="text-sm text-primary underline underline-offset-4">{t("Επιστροφή στο κατάστημα", "Back to the shop")}</Link>
      <h1 className="mt-6 text-3xl font-semibold sm:text-4xl">{t("Όροι και Προϋποθέσεις", "Terms and Conditions")}</h1>
      <p className="mt-3 text-muted-foreground">{t("Φαρμακείο Πόπη Μυλωνά · Προσχέδιο 22 Δεκεμβρίου 2026", "Pharmacy Popi Mylona · Draft dated 22 December 2026")}</p>
      <div className="mt-6 rounded-xl border bg-secondary p-5 text-sm leading-7">
        {t("Προσχέδιο προς έγκριση από το φαρμακείο και νομικό έλεγχο. Η πολιτική παράδοσης δεν έχει οριστικοποιηθεί εδώ.", "Draft for pharmacy approval and legal review. The delivery policy has not been finalised here.")}
      </div>
      <div className="mt-10 space-y-8">
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl font-semibold">{section.title}</h2>
            <p className="mt-3 leading-8 text-muted-foreground">{section.text}</p>
          </section>
        ))}
        <section>
          <h2 className="text-xl font-semibold">{t("8. Στατιστικά επισκέψεων και φιλοξενία", "8. Visit statistics and hosting")}</h2>
          <div className="mt-3 space-y-3 leading-8 text-muted-foreground">
            <p>{t("Η Lovable συλλέγει για εμάς στατιστικά χωρίς cookies, χωρίς αποθήκευση στη συσκευή σας, χωρίς διατήρηση διευθύνσεων IP και χωρίς ταυτοποίηση επισκεπτών. Καταγράφει σελίδες που επισκέπτεστε, προέλευση επισκέψεων, χώρα, πρόγραμμα περιήγησης, λειτουργικό σύστημα, τύπο συσκευής, χρόνο παραμονής, ταχύτητα φόρτωσης, σφάλματα και κλικ. Τα αναλυτικά δεδομένα διατηρούνται για 90 ημέρες και οι ημερήσιες συνόψεις για ένα έτος.", "Lovable collects statistics for us without cookies, storing anything on your device, keeping IP addresses or identifying visitors. It records pages visited, where visitors came from, country, browser, operating system, device type, time on page, loading speed, errors and clicks. Detailed data is kept for 90 days and daily summaries for a year.")}</p>
            <p>{t("Καταγράφουμε κλικ και άλλες ενέργειες για κάθε επισκέπτη, εκτός αν το πρόγραμμα περιήγησής σας στέλνει σήμα Global Privacy Control. Μετράμε βασικά στατιστικά επισκέψεων για κάθε επισκέπτη: σελίδες, χρόνο παραμονής, ταχύτητα και σφάλματα. Αυτό δεν χρησιμοποιεί cookies και δεν σας ταυτοποιεί.", "We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn’t identify you.")}</p>
            <p>{t("Η Lovable συλλέγει αυτά τα δεδομένα για εμάς. Η ", "Lovable collects this data for us. ")}<a href="https://lovable.dev/privacy" className="text-primary underline underline-offset-4">{t("πολιτική απορρήτου της Lovable", "Lovable’s privacy policy")}</a>{t(" εξηγεί πώς τα διαχειρίζεται.", " explains how it handles it.")}</p>
            <p>{t("Ο πάροχος φιλοξενίας ορίζει ένα απολύτως απαραίτητο cookie. Εξασφαλίζει ότι κάθε σελίδα που φορτώνετε προέρχεται από την ίδια έκδοση της ιστοσελίδας. Δεν περιέχει πληροφορίες για εσάς και λήγει εντός 7 ημερών. Αυτή η ενότητα δεν αποτελεί πλήρη πολιτική απορρήτου για λογαριασμούς, παραγγελίες ή πληρωμές.", "Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days. This section is not a complete privacy policy for accounts, orders or payments.")}</p>
          </div>
        </section>
        <section className="rounded-xl border p-6">
          <h2 className="text-xl font-semibold">{t("9. Επικοινωνία", "9. Contact")}</h2>
          <p className="mt-3 leading-8 text-muted-foreground">{t("Για ερωτήσεις σχετικά με αυτούς τους όρους ή την παραγγελία σας:", "For questions about these terms or your order:")}</p>
          <div className="mt-3 flex flex-col items-start gap-3">
            <a href={PHARMACY_PHONE_HREF} className="text-primary underline underline-offset-4">{PHARMACY_PHONE_DISPLAY}</a>
            <a href={PHARMACY_EMAIL_HREF} className="break-all text-primary underline underline-offset-4">{PHARMACY_EMAIL}</a>
          </div>
        </section>
      </div>
    </article>
  );
}