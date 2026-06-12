import React from 'react'
import "../App.css"
import { Link, useNavigate } from 'react-router-dom'
export default function LandingPage() {


    const navigate = useNavigate();

    return (
        <div className='landingPageContainer'>
            <nav>
                <div className='navHeader'>
                    <h2>Zonex</h2>
                </div>
                <ul className='navList'>
                    <li><button className="navButton" onClick={() => navigate("/meet/aljk23")}>Join as Guest</button></li>
                    <li><Link to="/auth" className="navLink">Register</Link></li>
                    <li><Link to="/auth" className="navButton primary">Login</Link></li>
                </ul>
            </nav>


            <main className="landingMainContainer">
                <section className='heroText'>
                    <h1><span style={{ color: "#FF9839" }}>Connect</span> with your loved Ones</h1>

                    <p>Cover a distance by Zonex</p>
                    <Link to={"/auth"} className="getStartedButton">Get Started</Link>
                </section>
                <section className='heroImage'>
                    <img src="/mobile.png" alt="Illustration of a person on a video call on a large mobile phone screen" />
                </section>
            </main>

            <section className="featuresSection">
                <h2>Why Choose Zonex?</h2>
                <div className="featureCards">
                    <div className="featureCard">
                        <h3>Secure & Private</h3>
                        <p>Your meetings are protected with industry-standard encryption, ensuring your conversations stay between you and your participants.</p>
                    </div>
                    <div className="featureCard">
                        <h3>High Quality</h3>
                        <p>Experience crystal clear video and audio quality for seamless communication without interruptions.</p>
                    </div>
                    <div className="featureCard">
                        <h3>Real-time Chat</h3>
                        <p>Communicate instantly with built-in text messaging during your video calls.</p>
                    </div>
                </div>
            </section>

            <section className="howItWorksSection">
                <h2>How It Works</h2>
                <div className="stepsContainer">
                    <div className="stepCard">
                        <div className="stepNumber">1</div>
                        <h3>Create an Account</h3>
                        <p>Sign up for free and get access to your personalized meeting dashboard.</p>
                    </div>
                    <div className="stepCard">
                        <div className="stepNumber">2</div>
                        <h3>Generate a Code</h3>
                        <p>Start a new meeting to instantly receive a secure, unique meeting code.</p>
                    </div>
                    <div className="stepCard">
                        <div className="stepNumber">3</div>
                        <h3>Share & Connect</h3>
                        <p>Share the code with your friends or colleagues and start collaborating.</p>
                    </div>
                </div>
            </section>

            <footer className="footer">
                <div className="footerContent">
                    <h2>Zonex</h2>
                    <p>© {new Date().getFullYear()} Zonex Video Calling. All rights reserved.</p>
                </div>
            </footer>
        </div>
    )
}
