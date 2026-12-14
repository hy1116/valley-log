package com.valleylog;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.valleylog.farm.FarmNotFoundException;
import com.valleylog.farm.InvalidIngestTokenException;
import com.valleylog.mod.ModPackageUnavailableException;
import com.valleylog.save.SaveParseException;

@RestControllerAdvice
class ApiExceptionHandler {

    @ExceptionHandler(SaveParseException.class)
    ProblemDetail invalidSave(SaveParseException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(InvalidIngestTokenException.class)
    ProblemDetail invalidToken(InvalidIngestTokenException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, e.getMessage());
    }

    @ExceptionHandler(ModPackageUnavailableException.class)
    ProblemDetail modUnavailable(ModPackageUnavailableException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
    }

    @ExceptionHandler(FarmNotFoundException.class)
    ProblemDetail notFound(FarmNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }
}
