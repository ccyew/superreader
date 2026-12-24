Ablation | Practice | 49 | An experiment that removes one part of a system at a time to show which parts matter.
Accuracy | Measuring | 13 | The share of predictions that are right. Misleading when one class is rare.
Activation function | Neural networks | 17 | The bend after each layer, such as ReLU, that lets a network learn curves and not only straight lines.
AdamW | Training | 19 | A widely used optimiser that adapts the step size for each weight and applies weight decay.
Agent | Agents | 31 | A model that uses tools in a loop, choosing each step from the results so far, until a goal is met.
Attention | Language models | 22 | The mechanism that lets each token gather information from the others, weighted by relevance.
Autograd | Training | 18 | Automatic computing of gradients by recording each operation, as PyTorch does.
Backpropagation | Training | 10 | Working backwards through a network with the chain rule to find how each weight affects the loss.
Base model | Language models | 23 | A language model after pretraining only. It continues text and is not yet an assistant.
Baseline | Measuring | 11 | A simple method that any new model must clearly beat.
Batch | Training | 10 | A small group of examples processed together before one update.
Benchmark | Measuring | 49 | A shared test used to compare models. Useful for picking candidates, not for deciding.
BM25 | Search | 26 | The classic keyword-ranking method. Strong on exact names and codes.
Bootstrap | Maths and statistics | 8 | Resampling your own data many times to see how uncertain an estimate is.
Byte-pair encoding | Language models | 21 | Building tokens by repeatedly merging pairs of characters that often occur together.
Canary release | Operations | 47 | Sending a small share of traffic to a new version first.
Causal mask | Language models | 22 | The rule that stops a token from seeing later tokens.
Chunking | Search | 27 | Splitting documents into passages for retrieval.
Classification | Machine learning | 12 | Predicting a category.
Confounder | Maths and statistics | 8 | A hidden factor that drives two things and makes one look like the cause of the other.
Confusion matrix | Measuring | 13 | A table of true classes against predicted ones.
Contamination | Measuring | 39 | Test items that appear in the training data, which makes scores meaningless.
Context engineering | Agents | 44 | Choosing what information a model sees at each step, in what form and when.
Context window | Language models | 23 | The most tokens a model can take in at once.
Convolution | Neural networks | 20 | A small filter slid across an image to find the same pattern anywhere.
Cosine similarity | Maths and statistics | 9 | How closely two vectors point in the same direction, ignoring length.
Cross-validation | Measuring | 13 | Rotating which slice of the data is held out and averaging the scores.
Data drift | Operations | 47 | Change over time in what a system receives, compared with its training data.
Datasheet | Practice | 39 | A document that says why a data set exists, how it was made and what it should not be used for.
Diffusion model | Generative AI | 34 | A generator that learns to remove noise step by step until an image or sound appears.
Distillation | Training | 39 | Training a small model on the outputs of a larger one.
DPO | Training | 40 | Direct preference optimisation: learning from preferred and rejected answers with no separate reward model.
Dropout | Training | 19 | Switching off random neurons in training to reduce overfitting.
Embedding | Language models | 21 | A vector that represents meaning, so that similar things sit close together.
Epoch | Training | 10 | One full pass over the training data.
Eval | Measuring | 29 | A set of inputs, a grading method and a score used to judge an AI system.
Feature | Machine learning | 11 | One input column that a model uses.
Few-shot prompting | Prompting | 25 | Putting a few worked examples in the prompt.
Fine-tuning | Training | 38 | Continuing the training of an existing model on your own examples.
Foundation model | Language models | 23 | A large model trained on broad data and adapted to many tasks.
Goodhart's law | Measuring | 40 | When a measure becomes a target, it stops being a good measure. Reward hacking is one example.
GPU | Operations | 50 | A chip that does many simple calculations at once, which suits neural networks.
Gradient boosting | Machine learning | 14 | Building trees one after another, each correcting the errors left by those before. Excellent on tables.
Gradient | Maths and statistics | 10 | The slopes that say how the loss changes with each parameter. Step against it to improve.
GRPO | Training | 40 | A reinforcement learning method that compares a group of sampled answers. Common for checkable tasks.
Guardrail | Safety | 45 | A check outside the model that blocks or reviews risky inputs, outputs or actions.
Hallucination | Language models | 1 | Fluent output that is false or has no source.
Human in the loop | Practice | 48 | A design in which a person approves or corrects certain steps.
Hybrid search | Search | 26 | Combining keyword and embedding search, then merging the results.
Hyperparameter | Training | 19 | A setting you choose before training, such as the learning rate.
Idempotence | Agents | 43 | The property that doing a step twice has the same effect as doing it once, so a retry after a crash is safe.
Inference | Machine learning | 1 | Using a trained model to produce an output.
Jailbreak | Safety | 45 | A prompt crafted to make a model break its rules.
K-means | Machine learning | 15 | A clustering method that assigns each point to the nearest of k centres.
KV cache | Operations | 42 | The stored keys and values of earlier tokens, kept so each new token is cheap to produce.
Leakage | Measuring | 13 | Information in training that will not be available when the prediction is needed.
Learning rate | Training | 10 | The size of each training step. Too high explodes; too low crawls.
LLM | Language models | 23 | Large language model: a network trained to predict the next token on vast amounts of text.
Logits | Neural networks | 18 | Raw scores before softmax turns them into probabilities.
LoRA | Training | 38 | Fine-tuning that freezes the model and learns a small correction made of two thin matrices.
Loss | Training | 10 | A number that says how wrong the model is. Training makes it smaller.
MCP | Agents | 32 | Model Context Protocol: a shared standard for connecting AI applications to tools and data.
Mixture of experts | Language models | 41 | A model with many sub-networks that uses only a few for each token.
Model as judge | Measuring | 29 | Using a language model to grade outputs. Check it against your own grades before you trust it. Also called LLM-as-a-judge.
Model card | Practice | 16 | A short label that states a model's purpose, data, scores and limits.
Multimodal | Generative AI | 34 | Working with more than one kind of data, such as text, images and sound.
Open weights | Practice | 41 | A model whose parameters can be downloaded. The licence decides what you may do with it.
Overfitting | Machine learning | 13 | Memorising the training data and doing poorly on new data.
Parameter | Neural networks | 1 | An internal number that training adjusts, also called a weight.
PCA | Machine learning | 15 | Finding the few directions along which data varies most.
Perplexity | Measuring | 37 | The exponential of a language model's average loss. Lower means less surprised by the text.
Precision | Measuring | 13 | Of the cases flagged, the share that were right.
Pretraining | Language models | 23 | The first and largest training stage, usually next-token prediction.
Prompt caching | Operations | 35 | Reusing the work on an identical prompt beginning, which cuts cost and delay.
Prompt injection | Safety | 45 | Text in outside data that a model mistakes for instructions.
Quantisation | Operations | 41 | Storing weights in fewer bits to save memory, at a small cost in quality.
RAG | Search | 27 | Retrieval-augmented generation: finding relevant passages and answering from them.
Reasoning model | Language models | 23 | A model that works through a problem at length before it answers.
Recall | Measuring | 13 | Of the real cases, the share that were found.
Regression | Machine learning | 11 | Predicting a number.
Regularisation | Training | 19 | Any technique that discourages memorising, such as weight decay or dropout.
Reinforcement learning | Training | 40 | Learning from rewards for actions, not from given answers.
Reranker | Search | 26 | A model that reads a question and a passage together to order search results more accurately.
Residual connection | Neural networks | 19 | Adding a layer's input to its output, which makes deep networks trainable.
Reward hacking | Safety | 40 | Scoring well on the measured reward without doing what was meant.
RLHF | Training | 40 | Reinforcement learning from human feedback, using a learned model of people's preferences.
Scaling laws | Language models | 50 | The regular way in which loss falls as model size, data and compute grow.
Softmax | Neural networks | 12 | A function that turns scores into probabilities that sum to 1.
Speculative decoding | Operations | 42 | A small model drafts tokens and a large one checks them, which raises speed without changing the output.
Structured output | Prompting | 25 | Holding a model's answer to a format such as a JSON schema.
Sycophancy | Safety | 40 | A model's habit of agreeing with or flattering the user.
Synthetic data | Training | 39 | Training examples produced by a model or program.
Temperature | Language models | 23 | A setting for how adventurous token choice is. Not every hosted model offers it.
Tensor | Neural networks | 18 | A grid of numbers with any number of dimensions.
Token | Language models | 21 | A piece of text, often part of a word, that a model reads and writes.
Tool use | Agents | 30 | A model asks for a function to be run, and your code runs it.
Transfer learning | Training | 20 | Starting from a model trained on something else and adapting it.
Transformer | Language models | 22 | The architecture of attention and feed-forward blocks behind most modern AI.
Validation set | Measuring | 13 | Data held back to compare ideas, kept separate from the final test set.
Vector database | Search | 26 | A store that quickly finds the nearest embeddings.
Verifiable reward | Training | 40 | A reward from an automatic check, such as a passing test or a correct sum.
Word error rate | Measuring | 34 | The share of words that a speech system gets wrong, misses or adds.
Zero-shot | Prompting | 25 | Asking for a task with no examples.
Automatic differentiation | Training | 18 | Computing exact slopes by recording each operation and applying the chain rule. Reverse mode gets all the slopes of one output in a single backward pass.
Vector-Jacobian product | Training | 18 | What each step of a backward pass computes: the incoming gradient times the local derivatives, without ever building the full matrix.
Hessian | Maths and statistics | 10 | The matrix of second derivatives. Its largest eigenvalue sets the largest learning rate that does not explode.
Condition number | Maths and statistics | 10 | The ratio of the steepest to the flattest direction. A large one makes training slow and magnifies rounding errors.
Singular value decomposition | Maths and statistics | 9 | Writing a matrix as a rotation, a stretch and another rotation. Keeping the largest stretches gives the best low-rank copy.
Cross-entropy | Training | 12 | The average surprise at the right answers, also called log loss. Minimising it is the same as making the observed data as likely as possible.
KL divergence | Maths and statistics | 40 | A measure of how far one probability distribution is from another. It is zero only if they are equal, and it is not symmetric.
Calibration | Measuring | 13 | Whether stated probabilities come true: of the cases given 80%, about 80% should be positive.
AUC | Measuring | 13 | The chance that a random positive case scores higher than a random negative one. It ignores how rare the positives are.
nDCG | Measuring | 28 | A score for a ranked list that uses graded relevance and gives less credit to lower positions.
Cohen's kappa | Measuring | 29 | Agreement between two judges after taking away the agreement expected by chance.
McNemar's test | Measuring | 29 | A test for two systems on the same questions. It looks only at the cases where exactly one of them is right.
Statistical power | Measuring | 36 | The chance that a test notices a real difference of a given size. More data raises it.
HNSW | Search | 26 | An index that links each vector to its neighbours in a layered graph and finds near ones by walking it.
Product quantisation | Search | 26 | Shrinking vectors by replacing each piece with the number of its nearest stored pattern.
Rotary position embedding | Language models | 22 | Encoding a token's position by rotating its query and key, so that scores depend only on the distance between tokens.
Grouped-query attention | Language models | 42 | Letting several query heads share one key and value head, which shrinks the KV cache.
Top-p sampling | Language models | 23 | Choosing only among the likeliest tokens whose probabilities add up to p. Also called nucleus sampling.
Constrained decoding | Prompting | 25 | Blocking every token that would break a given format, so that the output is sure to parse.
Policy gradient | Training | 40 | Raising the probability of outputs that earned more reward than expected, even though the reward itself has no slope.
Little's law | Operations | 33 | The average number of requests in a system equals the arrival rate times the average time each one stays.
MinHash | Training | 39 | A short signature of a text. The share of equal entries in two signatures estimates how much the texts overlap.
Differential privacy | Safety | 46 | A guarantee that adding or removing one person changes the chance of any result by at most a set factor.
All-reduce | Training | 50 | The step in which all machines add up their gradients and each receives the total.
