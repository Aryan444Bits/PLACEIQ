// Central export for all Mongoose models
module.exports = {
  User: require('./User'),
  Company: require('./Company'),
  StudentProfile: require('./StudentProfile'),
  Resume: require('./Resume'),
  Job: require('./Job'),
  PlacementDrive: require('./PlacementDrive'),
  JobApplication: require('./JobApplication'),
  MockInterview: require('./MockInterview'),
  InterviewMessage: require('./InterviewMessage'),
  CodingChallenge: require('./CodingChallenge'),
  CodingSubmission: require('./CodingSubmission'),
  LearningRoadmap: require('./LearningRoadmap'),
  RoadmapProgress: require('./RoadmapProgress'),
  ProjectReview: require('./ProjectReview'),
  Notification: require('./Notification'),
};
