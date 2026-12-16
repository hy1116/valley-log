package com.valleylog;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.valleylog.comment.CommentForbiddenException;
import com.valleylog.comment.CommentNotFoundException;
import com.valleylog.comment.CommentRateLimitedException;
import com.valleylog.farm.FarmNotFoundException;
import com.valleylog.farm.FarmRateLimitedException;
import com.valleylog.farm.FarmWithoutDataException;
import com.valleylog.guestbook.GuestbookClosedException;
import com.valleylog.guestbook.GuestbookEntryNotFoundException;
import com.valleylog.guide.GuideForbiddenException;
import com.valleylog.guide.GuideNotFoundException;
import com.valleylog.guide.InvalidGuideCategoryException;
import com.valleylog.farm.GoalNotFoundException;
import com.valleylog.farm.InvalidGoalException;
import com.valleylog.farm.InvalidIngestTokenException;
import com.valleylog.farm.InvalidPhotoException;
import com.valleylog.farm.NotFarmOwnerException;
import com.valleylog.farm.PhotoNotFoundException;
import com.valleylog.farm.PhotoOffException;
import com.valleylog.mod.ModPackageUnavailableException;
import com.valleylog.save.SaveParseException;

import jakarta.servlet.http.HttpServletRequest;

@RestControllerAdvice
class ApiExceptionHandler {

    private final AccessLog accessLog;

    ApiExceptionHandler(AccessLog accessLog) {
        this.accessLog = accessLog;
    }

    @ExceptionHandler(SaveParseException.class)
    ProblemDetail invalidSave(SaveParseException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(InvalidIngestTokenException.class)
    ProblemDetail invalidToken(InvalidIngestTokenException e, HttpServletRequest request) {
        accessLog.refused(AccessLog.Kind.KEY_REJECTED, request);
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, e.getMessage());
    }

    @ExceptionHandler(ModPackageUnavailableException.class)
    ProblemDetail modUnavailable(ModPackageUnavailableException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
    }

    @ExceptionHandler(CommentNotFoundException.class)
    ProblemDetail commentNotFound(CommentNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(CommentForbiddenException.class)
    ProblemDetail commentForbidden(CommentForbiddenException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, e.getMessage());
    }

    @ExceptionHandler(CommentRateLimitedException.class)
    ProblemDetail commentRateLimited(CommentRateLimitedException e, HttpServletRequest request) {
        accessLog.refused(AccessLog.Kind.RATE_LIMITED, request);
        return ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, e.getMessage());
    }

    @ExceptionHandler(GuideNotFoundException.class)
    ProblemDetail guideNotFound(GuideNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(GuideForbiddenException.class)
    ProblemDetail guideForbidden(GuideForbiddenException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, e.getMessage());
    }

    @ExceptionHandler(InvalidGuideCategoryException.class)
    ProblemDetail guideCategory(InvalidGuideCategoryException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(GuestbookClosedException.class)
    ProblemDetail guestbookClosed(GuestbookClosedException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
    }

    @ExceptionHandler(NotFarmOwnerException.class)
    ProblemDetail notFarmOwner(NotFarmOwnerException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, e.getMessage());
    }

    @ExceptionHandler(FarmWithoutDataException.class)
    ProblemDetail farmWithoutData(FarmWithoutDataException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage());
    }

    @ExceptionHandler(InvalidGoalException.class)
    ProblemDetail invalidGoal(InvalidGoalException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(GoalNotFoundException.class)
    ProblemDetail goalNotFound(GoalNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(InvalidPhotoException.class)
    ProblemDetail invalidPhoto(InvalidPhotoException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(PhotoNotFoundException.class)
    ProblemDetail photoNotFound(PhotoNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(PhotoOffException.class)
    ProblemDetail photoOff(PhotoOffException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
    }

    @ExceptionHandler(GuestbookEntryNotFoundException.class)
    ProblemDetail guestbookEntryNotFound(GuestbookEntryNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(FarmRateLimitedException.class)
    ProblemDetail farmRateLimited(FarmRateLimitedException e, HttpServletRequest request) {
        accessLog.refused(AccessLog.Kind.RATE_LIMITED, request);
        return ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, e.getMessage());
    }

    @ExceptionHandler(FarmNotFoundException.class)
    ProblemDetail notFound(FarmNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }
}
