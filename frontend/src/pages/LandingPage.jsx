import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import Hero from "../components/sections/Hero";
import ProductPreview from "../components/sections/ProductPreview";
import Features from "../components/sections/Features";
import HowItWorks from "../components/sections/HowItWorks";
import ClosingCta from "../components/sections/ClosingCta";

export default function LandingPage() {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content">
        <Hero />
        <ProductPreview />
        <Features />
        <HowItWorks />
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
