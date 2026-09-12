import { Annotation } from "@langchain/langgraph";

const InterviewState = Annotation.Root({

    action: Annotation(),

    type: Annotation(),

    role: Annotation(),

    useResume: Annotation(),

    resume: Annotation(),

    questions: Annotation(),

    question: Annotation(),

    answer: Annotation(),

    difficulty: Annotation(),

    feedback: Annotation(),

    report: Annotation(),

    completed: Annotation(),

    questionIndex: Annotation(),

});

export default InterviewState;