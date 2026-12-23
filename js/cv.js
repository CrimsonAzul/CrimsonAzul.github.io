// Everything the site says about me that the search box and the terminal can quote.
// Source: my CV and the READMEs of the public repositories. Edit here to update both.

export const LINKS = {
  github: 'https://github.com/CrimsonAzul',
  linkedin: 'https://www.linkedin.com/in/el-azzouzi-el-mehdi-ab9847364',
};
const gh = r => `https://github.com/CrimsonAzul/${r}`;

export const PASSAGES = [
  { title: 'Internship', from: 'CV, profile', to: '#contact', text: 'I am looking for a 6-month final-year internship (PFE) in AI, NLP or Data Science, available from February 2027.', keys: 'available internship start date' },
  { title: 'Profile', from: 'CV, profile', to: '#top', text: 'I am a 5th-year engineering student at EMSI Marrakech, AI and Data Science track. I build complete AI systems and evaluate them on held-out test sets.', keys: 'student ai data science who' },
  { title: 'Location', from: 'CV, header', to: '#contact', text: 'I live in Marrakech, Morocco.', keys: 'marrakech city' },
  { title: 'Contact', from: 'CV, header', to: '#contact', text: 'The best way to contact me is LinkedIn. My code is on GitHub, under the name CrimsonAzul.', keys: 'contact linkedin github' },
  { title: 'Engineering degree', from: 'CV, education', to: '#path', text: 'Engineering degree in Computer Science and Networks, AI and Data Science track, at EMSI Marrakech, October 2022 to July 2027.', keys: 'degree emsi' },
  { title: 'Courses', from: 'CV, education', to: '#path', text: 'My courses at EMSI include Machine Learning, Deep Learning, Big Data (Hadoop and MapReduce), Data Mining, Distributed Systems and Databases.', keys: 'degree' },
  { title: 'High school', from: 'CV, education', to: '#path', text: 'High School Diploma in Physical Sciences, Lycée Achoala, Azli, Marrakech, 2022.', keys: 'baccalaureate bac' },
  { title: 'Spoken languages', from: 'CV, skills', to: '#skills', text: 'I speak Arabic (native), French (C1) and English (C1).', keys: 'languages' },

  { title: 'Projects', from: 'CV, AI projects', to: '#projects', text: 'My three main AI projects are Dar en Clair (a RAG assistant on Moroccan real estate law), adversarial testing of a driving policy, and federated learning written without a framework.', keys: 'projects best biggest main' },
  { title: 'Dar en Clair', from: 'README, dar-en-clair', to: '#dar-en-clair', text: 'Dar en Clair is a RAG assistant that answers questions on Moroccan real estate law from 7 legal texts in French and Arabic (1,217 articles, 1,523 chunks). It cites the exact article and runs on a local LLM.', keys: 'rag legal law retrieval assistant llm' },
  { title: 'LoRA fine tuning', from: 'README, dar-en-clair', to: '#dar-en-clair', text: 'I fine-tuned the bge-m3 embeddings with LoRA on 6,448 synthetic questions, in 56 minutes on a 6 GB laptop GPU. Recall@5 rose by 0.078 on the test set.', keys: 'lora fine tuning embeddings gpu' },
  { title: 'RAG test results', from: 'README, dar-en-clair', to: '#dar-en-clair', text: 'On its held-out test set, Dar en Clair gave 35 useful answers out of 51 (23 before), refused 7 of 9 trick questions and invented 0 citations.', keys: 'rag results evaluation test hallucination' },
  { title: 'Tax calculations', from: 'README, dar-en-clair', to: '#dar-en-clair', text: 'In Dar en Clair, taxes are computed by tested code with the rates of the 2026 tax code. The language model only reads the amounts in the question.', keys: 'tax' },
  { title: 'Darija', from: 'README, dar-en-clair', to: '#dar-en-clair', text: 'Dar en Clair also takes questions in Darija, but those answers are not reliable yet: only 2 of the 12 external Darija answers were right.', keys: 'darija limits weakness arabic' },

  { title: 'Adversarial testing of a driving policy', from: 'README, adversarial-av-testing', to: '#adversarial', text: 'My capstone trains a reinforcement learning adversary that searches for the avoidable, reproducible failures of a neural driver in the MetaDrive simulator.', keys: 'driving capstone reinforcement learning ppo' },
  { title: 'Driver', from: 'README, adversarial-av-testing', to: '#adversarial', text: 'The driver was trained with PPO (1.36M parameters, steering left to a rule-based controller). It succeeds on 98.2% of 495 unseen scenes of the easy tier.', keys: 'driving ppo reinforcement learning stable-baselines3 pytorch' },
  { title: 'Search results', from: 'README, adversarial-av-testing', to: '#adversarial', text: 'At an equal budget over 10 seeds, my RL adversary found 53.1 unique failures per 1,000 trials, against 39.7 for CMA-ES, 24.4 for random search and 13.0 for Bayesian optimisation.', keys: 'failures cma-es bayesian adversary compare' },
  { title: 'Imitation learning', from: 'README, adversarial-av-testing', to: '#adversarial', text: 'An earlier driver learned by imitation (DAgger, 13 rounds) and passed the easy tier at 99.4%, before I replaced it with one trained by reinforcement learning alone.', keys: 'dagger imitation driving' },

  { title: 'Federated learning', from: 'README, FederatedLearning-NonIID', to: '#federated', text: 'I wrote a federated learning system without a framework: Flask server, client protocol and FedAvg, one Docker container per client. On CIFAR-10 it reaches 87.6% on IID data and 77.0% under strong label skew.', keys: 'federated fedavg docker flask pytorch non-iid' },

  { title: 'HORTIS internship', from: 'CV, experience', to: '#path', text: 'July to August 2026: Full Stack and AI Development Intern at HORTIS Landscaping, Marrakech. I built a plant disease diagnosis tool from a photo and an internal job site management platform.', keys: 'experience intern company full stack' },
  { title: 'Plant disease diagnosis', from: 'CV, experience', to: '#path', text: 'The plant disease tool uses the Gemini API with structured JSON output: species, disease, confidence level and treatment.', keys: 'gemini vision photo plant' },
  { title: 'Job site platform', from: 'CV, experience', to: '#more', text: 'The HORTIS platform is built with Next.js, TypeScript and Supabase/PostgreSQL: clients, requests, recurring maintenance, interactive map, roles, row level security, CI and automated tests.', keys: 'react next.js typescript supabase postgresql full stack web' },
  { title: 'Freelance game matchmaking', from: 'CV, experience', to: '#path', text: 'Since August 2026 I work freelance on ranked matchmaking for an online fighting game: player ratings, queue and cross-server matching.', keys: 'freelance game experience multiplayer lua' },
  { title: 'SRM-MS internship', from: 'CV, experience', to: '#path', text: 'July 2025: IT Intern at SRM-MS Marrakech, where I deployed an internal Moodle training platform.', keys: 'experience intern company moodle' },

  { title: 'AI and machine learning skills', from: 'CV, skills', to: '#skills', text: 'PyTorch, scikit-learn, TensorFlow/Keras, Stable-Baselines3 (PPO), CNNs, imitation (DAgger) and federated learning.', keys: 'skills ai machine learning tensorflow keras' },
  { title: 'NLP and LLM skills', from: 'CV, skills', to: '#skills', text: 'RAG, LoRA fine-tuning (sentence-transformers, PEFT), reranking, local LLMs with Ollama, and the Gemini API.', keys: 'skills nlp llm rag ollama hugging face' },
  { title: 'Data skills', from: 'CV, skills', to: '#skills', text: 'SQL, PostgreSQL and pgvector, Supabase, NumPy, Hadoop/MapReduce, Power BI, and evaluation with recall@k and bootstrap intervals.', keys: 'skills data sql postgresql evaluation hadoop' },
  { title: 'Programming languages', from: 'CV, skills', to: '#skills', text: 'Python, SQL, C, C++, Java, JavaScript, TypeScript and Lua.', keys: 'skills programming languages' },
  { title: 'Tools', from: 'CV, skills', to: '#skills', text: 'FastAPI, Flask, Docker, Next.js, React, Git/GitHub, GitHub Actions and pytest.', keys: 'skills tools ci docker react next.js' },

  { title: 'TuneDeck', from: 'README, tunedeck', to: '#tools', text: 'TuneDeck is a Windows program in C# for fan curves and CPU and GPU tuning on ASUS laptops. A safety floor keeps the fans running when it gets hot, whatever the curve says.', keys: 'windows c# fan laptop gpu' },
  { title: 'Wi-Fi Overlay', from: 'README, wifi-overlay', to: '#tools', text: 'Wi-Fi Overlay is a small Windows program in C# that tells you whether your Wi-Fi or your internet line is the problem.', keys: 'windows c# network ping wifi' },
  { title: 'Perf Overlay', from: 'README, perf-overlay', to: '#tools', text: 'Perf Overlay is a tiny always-on-top readout of FPS, CPU and GPU for Windows, written in C#. It uses well under 0.1% of the CPU.', keys: 'windows c# fps performance' },
  { title: 'MLOps pipeline', from: 'GitHub, iris-mlops', to: '#more', text: 'iris-mlops deploys an Iris classifier (FastAPI) on Azure App Service with GitHub Actions, MLflow, JMeter, Prometheus and Grafana.', keys: 'mlops azure cloud devops deployment ci/cd' },
];

// Skill -> where it was used. Only links a public README or the CV can back up.
export const PROJECTS = [
  { id: 'dar', name: 'Dar en Clair', to: '#dar-en-clair', repo: gh('dar-en-clair') },
  { id: 'adv', name: 'Adversarial testing', to: '#adversarial', repo: gh('adversarial-av-testing') },
  { id: 'fed', name: 'Federated learning', to: '#federated', repo: gh('FederatedLearning-NonIID') },
  { id: 'hor', name: 'HORTIS platform and plant tool', to: '#more', repo: gh('hortisdev') },
  { id: 'mlo', name: 'Iris MLOps', to: '#more', repo: gh('iris-mlops') },
  { id: 'win', name: 'Windows programs', to: '#tools', repo: gh('tunedeck') },
];
export const SKILLS = {
  'AI and machine learning': [['PyTorch', 'dar adv fed'], ['Stable-Baselines3 (PPO)', 'adv'], ['Reinforcement learning', 'adv'], ['Imitation (DAgger)', 'adv'], ['Federated learning', 'fed'], ['CNNs', 'fed'], ['scikit-learn', 'adv mlo'], ['TensorFlow/Keras', '']],
  'NLP and LLMs': [['RAG', 'dar'], ['LoRA fine-tuning', 'dar'], ['Reranking', 'dar'], ['Local LLMs (Ollama)', 'dar'], ['Gemini API', 'hor dar']],
  'Data': [['PostgreSQL', 'dar hor'], ['pgvector', 'dar'], ['Supabase', 'hor'], ['Bootstrap evaluation', 'dar adv'], ['SQL', 'dar hor'], ['NumPy', 'adv fed'], ['Hadoop/MapReduce', ''], ['Power BI', '']],
  'Programming': [['Python', 'dar adv fed mlo'], ['TypeScript', 'dar hor'], ['C#', 'win'], ['JavaScript', ''], ['Lua', ''], ['C', ''], ['C++', ''], ['Java', '']],
  'Tools': [['FastAPI', 'dar mlo'], ['Flask', 'fed'], ['Docker', 'dar fed'], ['Next.js and React', 'dar hor'], ['GitHub Actions', 'dar fed hor mlo'], ['pytest', 'dar adv fed mlo']],
};
